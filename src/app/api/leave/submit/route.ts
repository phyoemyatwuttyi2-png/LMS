export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import {
  calculateBusinessDays,
  calculateAvailablePaidLeaveDays,
  ensureUnpaidLeaveWithinMonthlyLimit,
  getApplicableLeaveTypes,
  getDeductionLeaveType,
  requiresMedicalCertificate,
  resolveMaternityFlags,
} from "@/lib/leaveUtils";
import { normalizeEmploymentType, calculateMarriageLeaveEntitlement, syncLeaveBalancesForUser, getLeaveTypeDisplayName } from "@/lib/leaveEntitlements";
import { areTeamNamesEquivalent, normalizeName } from "@/lib/utils";
import type { LeaveTypeCode } from "@/lib/enums";
import { getDepartmentHeadIdForUser } from "@/lib/departmentHelpers";
import { isHrHeadOfDepartment } from "@/lib/session";
import { getLeaveSubmitEmailRecipients, getLeaveSubmitEmailDestinationLabel, buildLeaveSubmitEmailText } from "@/lib/leaveEmailHelpers";
import sendEmail from "@/lib/mailer";
import * as fs from "fs/promises";
import * as path from "path";
import { revalidatePath } from "next/cache";
import { getLeaveRequestDateValidationError, getLeaveRequestOverlapError } from "@/lib/leaveValidation";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const contentType = (req.headers.get("content-type") || "").toLowerCase();

  let leaveType: string | undefined;
  let sDate: string | undefined;
  let eDate: string | undefined;
  let isHalfDay: boolean | undefined;
  let startHalf: "AM" | "PM" | null | undefined;
  let endHalf: "AM" | "PM" | null | undefined;
  let reason: string | undefined;
  let medicalDocPath: string | null = null; // will hold JSON array of paths when multiple files
  let emailSubject: string | undefined;
  let emailBody: string | undefined;

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    leaveType = form.get("leaveType") as any;
    sDate = form.get("startDate") as any;
    eDate = form.get("endDate") as any;
    isHalfDay = Boolean(form.get("isHalfDay"));
    startHalf = form.get("startHalf") as any;
    endHalf = form.get("endHalf") as any;
    reason = form.get("reason") as any;
    emailSubject = (form.get("emailSubject") as string) || undefined;
    emailBody = (form.get("emailBody") as string) || undefined;

    // ── Multi-file upload (medicalDocuments[]) + legacy single-file fallback ──
    const MAX_FILE_SIZE = 5 * 1024 * 1024;
    const ALLOWED_TYPES = ["application/pdf", "image/png", "image/jpeg"];

    // Collect all files: prefer the multi-key, fall back to single key
    const rawMulti = form.getAll("medicalDocuments[]") as File[];
    const rawSingle = form.get("medicalDocument") as File | null;
    const rawFiles: File[] = rawMulti.length > 0 ? rawMulti : rawSingle ? [rawSingle] : [];
    const validFiles = rawFiles.filter((f) => f instanceof File && f.size > 0);

    if (validFiles.length > 0) {
      // Validate every file before writing any
      for (const file of validFiles) {
        const fileType =
          file.type ||
          (file.name?.endsWith(".pdf") ? "application/pdf" :
           file.name?.match(/\.(png)$/i) ? "image/png" :
           file.name?.match(/\.(jpg|jpeg)$/i) ? "image/jpeg" : "");
        if (!ALLOWED_TYPES.includes(fileType)) {
          return NextResponse.json(
            { error: `Invalid file type for "${file.name}". Allowed: PDF, PNG, JPG/JPEG.` },
            { status: 400 }
          );
        }
        if (file.size > MAX_FILE_SIZE) {
          return NextResponse.json(
            { error: `File "${file.name}" is too large. Maximum allowed size is 5 MB.` },
            { status: 400 }
          );
        }
      }

      const uploadDir = path.join(process.cwd(), "public", "uploads", "medical");
      await fs.mkdir(uploadDir, { recursive: true });

      const savedPaths: string[] = [];
      for (const file of validFiles) {
        const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
        const finalFilename = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safeName}`;
        const tempPath = path.join(uploadDir, `${finalFilename}.tmp`);
        const finalPath = path.join(uploadDir, finalFilename);
        try {
          await fs.writeFile(tempPath, Buffer.from(await file.arrayBuffer()));
          await fs.rename(tempPath, finalPath);
          savedPaths.push(`/uploads/medical/${finalFilename}`);
        } catch (writeErr) {
          try { await fs.unlink(tempPath); } catch { /* ignore */ }
          // Clean up already-saved files for this request
          await Promise.allSettled(
            savedPaths.map((p) => fs.unlink(path.join(process.cwd(), "public", p)))
          );
          return NextResponse.json({ error: String(writeErr) }, { status: 500 });
        }
      }

      // Store as JSON array (single path stays parseable as array too)
      medicalDocPath = JSON.stringify(savedPaths);

      // Best-effort cleanup of orphaned .tmp files older than 1 hour
      void (async () => {
        try {
          const all = await fs.readdir(uploadDir);
          const cutoff = Date.now() - 3_600_000;
          await Promise.all(
            all.map(async (f) => {
              if (!f.endsWith(".tmp")) return;
              try {
                const st = await fs.stat(path.join(uploadDir, f));
                if (st.mtimeMs < cutoff) await fs.unlink(path.join(uploadDir, f));
              } catch { /* ignore */ }
            })
          );
        } catch { /* ignore */ }
      })();
    }
  } else {
    const body = await req.json();
    leaveType = body.leaveType;
    if (leaveType === "UNPAID") leaveType = "UNPAID_MEDICAL";
    sDate = body.startDate;
    eDate = body.endDate;
    isHalfDay = body.isHalfDay;
    startHalf = body.startHalf && (body.startHalf === "AM" || body.startHalf === "PM" ? body.startHalf : null);
    endHalf = body.endHalf && (body.endHalf === "AM" || body.endHalf === "PM" ? body.endHalf : null);
    reason = body.reason;
    emailSubject = body.emailSubject as string | undefined;
    emailBody = body.emailBody as string | undefined;
  }

  if (!leaveType || !sDate || !eDate) return NextResponse.json({ error: "Missing parameters" }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, include: { department: true } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  let managerIdToAssign: string | null = null;
  // Route HR admin submissions to HR Head (HR_HOD), HODs/Managers to Super Admin
  if (user.role === "HR_ADMIN") {
    const hrHod = await prisma.user.findFirst({ where: { role: "HR_HOD", isActive: true } });
    if (hrHod) {
      managerIdToAssign = hrHod.id;
    } else {
      const superAdmin = await prisma.user.findFirst({ where: { role: "SUPER_ADMIN", isActive: true } });
      if (!superAdmin) {
        return NextResponse.json({ error: "No HR HOD or Super Admin available to review HR admin leave requests." }, { status: 500 });
      }
      managerIdToAssign = superAdmin.id;
    }
  } else if (user.role === "HR_HOD" || user.role === "MANAGER") {
    const superAdmin = await prisma.user.findFirst({ where: { role: "SUPER_ADMIN", isActive: true } });
    if (!superAdmin) {
      return NextResponse.json({ error: "No Super Admin available to review HR HOD/Manager leave requests." }, { status: 500 });
    }
    managerIdToAssign = superAdmin.id;
  } else {
    managerIdToAssign = await getDepartmentHeadIdForUser({
      userId: user.id,
      departmentId: user.departmentId ?? null,
      departmentName: user.departmentName ?? null,
    });
    if (!managerIdToAssign) {
      return NextResponse.json({ error: "Unable to locate your department manager." }, { status: 400 });
    }
  }

  // Enforce policy: Probation/Intern employees must use UNPAID_MEDICAL regardless of submitted value
  const empTypeNorm = normalizeEmploymentType(user.employmentType).toLowerCase();
  if (empTypeNorm === "probation" || empTypeNorm === "intern") {
    leaveType = "UNPAID_MEDICAL";
  }

  const typedLeaveType = leaveType as LeaveTypeCode;
  const applicableTypes = getApplicableLeaveTypes(user.employmentType);
  if (!applicableTypes.includes(typedLeaveType)) {
    return NextResponse.json(
      { error: `${leaveType} leave is not available for ${user.employmentType ?? "your"} employment type.` },
      { status: 400 }
    );
  }

  if (requiresMedicalCertificate(typedLeaveType) && !medicalDocPath) {
    return NextResponse.json(
      { error: "Medical leave requests require a medical certificate file attachment." },
      { status: 400 }
    );
  }

  const startDate = new Date(sDate as string);
  const endDate = new Date(eDate as string);

  const dateValidationError = getLeaveRequestDateValidationError({
    startDate,
    endDate,
    referenceDate: new Date(),
  });
  if (dateValidationError) {
    return NextResponse.json({ error: dateValidationError }, { status: 400 });
  }

  const overlapError = await getLeaveRequestOverlapError(session.user.id, startDate, endDate);
  if (overlapError) {
    return NextResponse.json({ error: overlapError }, { status: 400 });
  }

  const userTeamName = normalizeName(user.departmentName ?? user.department?.name ?? "");
  const isHrUser = user.role === "HR_ADMIN" || user.role === "HR_HOD";
  const restrictedDates = await prisma.restrictedDate.findMany({
    where: { date: { gte: startDate, lte: endDate } },
    include: { manager: { select: { role: true } } },
  });

  const hasRestrictedConflict = restrictedDates.some((restricted) => {
    const restrictedTeamName = normalizeName(restricted.teamName);
    const isGlobalRestricted = !restrictedTeamName || restrictedTeamName === "all";
    const isManagerRestriction = restricted.manager?.role === "MANAGER";
    if (isHrUser && isManagerRestriction) return false;
    if (isGlobalRestricted) return true;
    if (!isManagerRestriction) return true;
    return Boolean(userTeamName && areTeamNamesEquivalent(restricted.teamName, userTeamName));
  });

  if (hasRestrictedConflict) {
    return NextResponse.json(
      { error: "This date has been restricted by your Department Manager. Leave application is not allowed." },
      { status: 400 },
    );
  }

  let isUnpaid = false;
  let childbirthNumber: number | null = null;
  if (typedLeaveType === "MATERNITY") {
    const maternityFlags = resolveMaternityFlags(user.childbirthCount);
    isUnpaid = maternityFlags.isUnpaid;
    childbirthNumber = maternityFlags.childbirthNumber;
  }

  try {
    const totalDays = await calculateBusinessDays(startDate, endDate, Boolean(isHalfDay), startHalf, endHalf);
    const balanceLeaveType = getDeductionLeaveType(leaveType);

    // If the request spans multiple calendar years, split into year segments and compute paid/unpaid per year.
    let paidDays = 0;
    let unpaidDays = 0;
    const startYear = startDate.getFullYear();
    const endYear = endDate.getFullYear();

    if (startYear !== endYear) {
      for (let y = startYear; y <= endYear; y += 1) {
        const segStart = y === startYear ? startDate : new Date(y, 0, 1);
        const segEnd = y === endYear ? endDate : new Date(y, 11, 31);
        const segmentIsFirst = y === startYear;
        const segmentIsLast = y === endYear;
        const segmentDays = await calculateBusinessDays(
          segStart,
          segEnd,
          segmentIsFirst ? Boolean(isHalfDay) : false,
          segmentIsFirst ? startHalf : null,
          segmentIsLast ? endHalf : null,
        );

        // Ensure balance for this year based on the selected leave segment
        let yearBalance = await prisma.leaveBalance.findUnique({ where: { userId_leaveType: { userId: session.user.id, leaveType: balanceLeaveType } } });
        await syncLeaveBalancesForUser(prisma, session.user.id, { joinDate: user.joinDate, employmentType: user.employmentType, referenceDate: segEnd } as any);
        yearBalance = await prisma.leaveBalance.findUnique({ where: { userId_leaveType: { userId: session.user.id, leaveType: balanceLeaveType } } });
        const remainingThisYear = yearBalance?.remainingDays ?? 0;

        if (["ANNUAL", "CASUAL", "EMERGENCY"].includes(typedLeaveType)) {
          const paidThis = await calculateAvailablePaidLeaveDays({
            userId: session.user.id,
            leaveType: typedLeaveType,
            joinDate: user.joinDate ? new Date(user.joinDate) : null,
            startDate: segStart,
            endDate: segEnd,
            isHalfDay: segmentIsFirst ? Boolean(isHalfDay) : false,
            startHalf: segmentIsFirst ? startHalf : null,
            endHalf: segmentIsLast ? endHalf : null,
            balanceRemaining: remainingThisYear,
          });
          paidDays += paidThis;
          unpaidDays += Math.max(0, segmentDays - paidThis);
        } else {
          const paidThis = Math.min(segmentDays, remainingThisYear);
          paidDays += paidThis;
          unpaidDays += Math.max(0, segmentDays - paidThis);
        }
        totalRemaining += remainingThisYear;
      }
    } else {
      await syncLeaveBalancesForUser(prisma, session.user.id, { joinDate: user.joinDate, employmentType: user.employmentType, referenceDate: endDate } as any);
      const balance = await prisma.leaveBalance.findUnique({ where: { userId_leaveType: { userId: session.user.id, leaveType: balanceLeaveType } } });
      const remaining = balance?.remainingDays ?? 0;
      paidDays = ["ANNUAL", "CASUAL", "EMERGENCY"].includes(typedLeaveType)
        ? await calculateAvailablePaidLeaveDays({
            userId: session.user.id,
            leaveType: typedLeaveType,
            joinDate: user.joinDate ? new Date(user.joinDate) : null,
            startDate,
            endDate,
            isHalfDay: Boolean(isHalfDay),
            startHalf,
            endHalf,
            balanceRemaining: remaining,
          })
        : Math.min(totalDays, remaining);
      unpaidDays = Math.max(0, totalDays - paidDays);
    }

    // Compute total remaining across years (used for non-paid leave validation)
    let totalRemaining = 0;
    if (startYear === endYear) {
      const balForTotal = await prisma.leaveBalance.findUnique({ where: { userId_leaveType: { userId: session.user.id, leaveType: balanceLeaveType } } });
      totalRemaining = balForTotal?.remainingDays ?? 0;
    }

    if (typedLeaveType === "UNPAID_MEDICAL") {
      const unpaidLimitError = await ensureUnpaidLeaveWithinMonthlyLimit(
        session.user.id,
        startDate,
        endDate,
        30,
        startHalf,
        endHalf
      );
      if (unpaidLimitError) {
        return NextResponse.json({ error: unpaidLimitError }, { status: 400 });
      }
    } else if (unpaidDays > 30) {
      return NextResponse.json({ error: "Unpaid leave cannot exceed 30 days in a calendar month." }, { status: 400 });
    }

    if (typedLeaveType !== "UNPAID_MEDICAL" && !["ANNUAL", "CASUAL", "EMERGENCY"].includes(typedLeaveType) && totalRemaining < totalDays) {
      return NextResponse.json({ error: "Insufficient leave balance." }, { status: 400 });
    }

    if (typedLeaveType === "MARRIAGE") {
      const expectedDays = calculateMarriageLeaveEntitlement();
      const existingMarriageRequest = await prisma.leaveRequest.findFirst({
        where: {
          userId: session.user.id,
          leaveType: "MARRIAGE",
          status: { in: ["PENDING", "APPROVED"] },
        },
      });

      if (existingMarriageRequest) {
        return NextResponse.json({ error: "Marriage leave may only be requested once and must be taken in a single request." }, { status: 400 });
      }

      if (totalDays !== expectedDays) {
        return NextResponse.json({ error: `Marriage leave must be requested for exactly ${expectedDays} days in a single request.` }, { status: 400 });
      }
    }

    const requestsToCreate = [] as Array<{
      leaveType: string;
      totalDays: number;
      isUnpaid: boolean;
    }>;

    if (paidDays > 0) {
      requestsToCreate.push({ leaveType: typedLeaveType, totalDays: paidDays, isUnpaid: false });
    }
    if (unpaidDays > 0) {
      requestsToCreate.push({ leaveType: "UNPAID_MEDICAL", totalDays: unpaidDays, isUnpaid: true });
    }

    const createdRequests = [] as Array<{ id: string; status: string; isUnpaid: boolean }>;
    for (const requestPayload of requestsToCreate) {
      const created = await prisma.leaveRequest.create({
        data: {
          userId: session.user.id,
          leaveType: requestPayload.leaveType,
          startDate,
          endDate,
          totalDays: requestPayload.totalDays,
          isHalfDay: Boolean(isHalfDay),
          reason: reason || null,
          medicalDocument: medicalDocPath,
          isUnpaid: requestPayload.isUnpaid || isUnpaid,
          childbirthNumber,
          status: "PENDING",
          managerId: managerIdToAssign,
        },
      });
      if (created) {
        createdRequests.push(created as { id: string; status: string; isUnpaid: boolean });
      }
    }

    let notified = 0;
    let emailSent = false;
    let notificationLink = "/manager/approvals";
    if (managerIdToAssign) {
      const managerUser = await prisma.user.findUnique({ where: { id: managerIdToAssign } });
      const managerPosition = typeof managerUser?.position === 'string' ? managerUser.position.trim().toLowerCase() : '';
      const isHrManager = managerPosition === 'hr manager' || managerUser?.role === 'HR_ADMIN';
      const isSuperAdminRecipient = managerUser?.role === 'SUPER_ADMIN';
      notificationLink = isSuperAdminRecipient
        ? '/super-admin/manager/leave-approvals'
        : isHrManager
        ? '/hr-admin/leave-requests'
        : '/manager/approvals';

      const disp = getLeaveTypeDisplayName(typedLeaveType);
      await prisma.notification.create({
        data: {
          userId: managerIdToAssign,
          title: `Leave request from ${user.name}`,
          message: `${user.name} submitted a ${disp} leave request (${totalDays} day(s)) starting ${startDate.toDateString()}.`,
          link: notificationLink,
        },
      });
      notified = 1;
      try {
        if (isSuperAdminRecipient) {
          revalidatePath(`/super-admin/manager/leave-approvals`);
        } else if (isHrManager) {
          revalidatePath(`/hr-admin/leave-requests`);
          revalidatePath(`/hr-admin/leave`);
          revalidatePath(`/hr-admin/notifications`);
        } else {
          revalidatePath(`/manager/approvals`);
          revalidatePath(`/manager/dashboard`);
          revalidatePath(`/manager`);
          revalidatePath(`/manager/notifications`);
        }
      } catch { /* best-effort */ }
    }

    try {
      const recipients = await getLeaveSubmitEmailRecipients({
        userId: user.id,
        role: user.role,
        departmentId: user.departmentId ?? null,
        departmentName: user.departmentName ?? null,
      });
      // Create site notifications for recipients (avoid duplicating manager)
      const recipientsToNotify = recipients.filter((r) => r.id && r.id !== managerIdToAssign);
      if (recipientsToNotify.length > 0) {
        await Promise.all(
          recipientsToNotify.map((r) =>
            prisma.notification.create({
              data: {
                userId: r.id,
                title: `Leave request from ${user.name}`,
                message: `${user.name} submitted a ${getLeaveTypeDisplayName(typedLeaveType)} leave request (${totalDays} day(s)) starting ${startDate.toDateString()}.`,
                link: r.role === "SUPER_ADMIN"
                  ? "/super-admin/manager/leave-approvals"
                  : r.role === "HR_ADMIN" || r.role === "HR_HOD"
                  ? "/hr-admin/leave-requests"
                  : "/manager/approvals",
              },
            })
          )
        );
        notified += recipientsToNotify.length;
        try {
          revalidatePath(`/hr-admin/leave-requests`);
          revalidatePath(`/hr-admin/notifications`);
          revalidatePath(`/manager/notifications`);
        } catch {}
      }

      const emails = recipients.map((recipient) => recipient.email).filter(Boolean);
      if (emails.length > 0) {
        const subject = emailSubject?.trim() || `Leave request from ${user.name}`;
        const text = emailBody?.trim() || buildLeaveSubmitEmailText({
          submitterName: user.name || user.email || "Staff",
          submitterRole: user.role,
          leaveType,
          totalDays,
          startDate,
          endDate,
          reason: reason || null,
          reviewLink: notificationLink,
        });
        await sendEmail({
          to: emails,
          subject,
          text,
        });
        emailSent = true;
      }
    } catch (emailErr) {
      console.error("Leave submit email failed:", emailErr);
    }

    try {
      revalidatePath("/staff/dashboard");
      revalidatePath("/staff/leave");
    } catch {}

    return NextResponse.json({
      success: true,
      ids: createdRequests.map((created) => created.id),
      id: createdRequests[0]?.id ?? null,
      status: createdRequests[0]?.status ?? "PENDING",
      isUnpaid: createdRequests.some((created) => created.isUnpaid),
      childbirthNumber,
      notified,
      emailSent,
      paidDays,
      unpaidDays,
    });
  } catch (err: any) {
    console.error('LEAVE SUBMIT ERROR', err);
    return NextResponse.json({ error: err?.message || String(err) }, { status: 500 });
  }
}
