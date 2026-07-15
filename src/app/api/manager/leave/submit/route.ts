export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { syncLeaveBalancesForUser } from "@/lib/leaveEntitlements";
import sendEmail from "@/lib/mailer";
import { revalidatePath } from "next/cache";
import * as fs from "fs/promises";
import * as path from "path";
import {
  calculateAvailablePaidLeaveDays,
  calculateBusinessDays,
  ensureUnpaidLeaveWithinMonthlyLimit,
  getApplicableLeaveTypes,
  getDeductionLeaveType,
  requiresMedicalCertificate,
  resolveMaternityFlags,
} from "@/lib/leaveUtils";
import { normalizeEmploymentType, calculateMarriageLeaveEntitlement } from "@/lib/leaveEntitlements";
import { normalizeName } from "@/lib/utils";
import type { LeaveTypeCode } from "@/lib/enums";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const form = await req.formData();
  const rawEmployeeId = (form.get("employeeId") as string)?.trim() || "";
  let employeeId = rawEmployeeId || session.user.id;
  let leaveType = (form.get("leaveType") as string) || "ANNUAL";
  if (leaveType === "UNPAID") leaveType = "UNPAID_MEDICAL";
  let sDate = form.get("startDate") as any;
  let eDate = form.get("endDate") as any;
  const isHalfDay = Boolean(form.get("isHalfDay"));
  const startHalf = (form.get("startHalf") as any) || null;
  const endHalf = (form.get("endHalf") as any) || null;
  const reason = (form.get("reason") as string) || null;
  let medicalDocPath: string | null = null;

  // Handle file uploads (multi-file or legacy single)
  const MAX_FILE_SIZE = 5 * 1024 * 1024;
  const ALLOWED_TYPES = ["application/pdf", "image/png", "image/jpeg"];

  const rawMulti = form.getAll("medicalDocuments[]") as File[];
  const rawSingle = form.get("medicalDocument") as File | null;
  const rawFiles: File[] = rawMulti.length > 0 ? rawMulti : rawSingle ? [rawSingle] : [];
  const validFiles = rawFiles.filter((f) => f instanceof File && f.size > 0);

  if (validFiles.length > 0) {
    for (const file of validFiles) {
      const fileType =
        file.type ||
        (file.name?.endsWith(".pdf") ? "application/pdf" :
         file.name?.match(/\.(png)$/i) ? "image/png" :
         file.name?.match(/\.(jpg|jpeg)$/i) ? "image/jpeg" : "");
      if (!ALLOWED_TYPES.includes(fileType)) {
        return NextResponse.json({ error: `Invalid file type for "${file.name}". Allowed: PDF, PNG, JPG/JPEG.` }, { status: 400 });
      }
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json({ error: `File "${file.name}" is too large. Maximum allowed size is 5 MB.` }, { status: 400 });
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
        await Promise.allSettled(savedPaths.map((p) => fs.unlink(path.join(process.cwd(), "public", p))).map((p)=>p.catch?.(()=>{})));
        return NextResponse.json({ error: String(writeErr) }, { status: 500 });
      }
    }
    medicalDocPath = JSON.stringify(savedPaths);

    // best-effort cleanup of orphan .tmp files older than 1 hour
    void (async () => {
      try {
        const all = await fs.readdir(uploadDir);
        const cutoff = Date.now() - 3_600_000;
        await Promise.all(all.map(async (f) => {
          if (!f.endsWith('.tmp')) return;
          try {
            const st = await fs.stat(path.join(uploadDir, f));
            if (st.mtimeMs < cutoff) await fs.unlink(path.join(uploadDir, f));
          } catch {}
        }));
      } catch {}
    })();
  }

  if (!employeeId || !sDate || !eDate) return NextResponse.json({ error: "Missing parameters" }, { status: 400 });

  // Support resolving the target employee by either internal `id` or by their
  // public `employeeId` (staff number). Managers often enter the staff number
  // in the form, so try both lookups to avoid false "Employee not found" errors.
  let employee = await prisma.user.findUnique({ where: { id: employeeId }, include: { department: true } });
  if (!employee) {
    employee = await prisma.user.findUnique({ where: { employeeId: employeeId }, include: { department: true } });
    if (employee) {
      employeeId = employee.id;
    }
  }
  if (!employee) return NextResponse.json({ error: "Employee not found" }, { status: 404 });

  // Enforce policy for the target employee
  const empTypeNorm = normalizeEmploymentType(employee.employmentType).toLowerCase();
  if (empTypeNorm === "probation" || empTypeNorm === "intern") {
    leaveType = "UNPAID_MEDICAL";
  }

  const typedLeaveType = leaveType as LeaveTypeCode;
  const applicableTypes = getApplicableLeaveTypes(employee.employmentType);
  if (!applicableTypes.includes(typedLeaveType)) {
    return NextResponse.json({ error: `${leaveType} leave is not available for ${employee.employmentType ?? "this"} employment type.` }, { status: 400 });
  }

  if (requiresMedicalCertificate(typedLeaveType) && !medicalDocPath) {
    return NextResponse.json({ error: "Medical leave requests require a medical certificate file attachment." }, { status: 400 });
  }

  const startDate = new Date(sDate as string);
  const endDate = new Date(eDate as string);

  try {
    const totalDays = await calculateBusinessDays(startDate, endDate, Boolean(isHalfDay), startHalf, endHalf);

    const typedLeaveType = leaveType as LeaveTypeCode;
    if (typedLeaveType === "MARRIAGE") {
      const expectedDays = calculateMarriageLeaveEntitlement();
      const existingMarriageRequest = await prisma.leaveRequest.findFirst({
        where: {
          userId: employeeId,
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

    const balanceLeaveType = getDeductionLeaveType(leaveType);

    // Handle cross-year range by splitting into per-year segments and using that year's balance pool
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

        await syncLeaveBalancesForUser(prisma, employeeId, { joinDate: employee.joinDate, employmentType: employee.employmentType, referenceDate: segEnd } as any);
        const yearBalance = await prisma.leaveBalance.findUnique({ where: { userId_leaveType: { userId: employeeId, leaveType: balanceLeaveType } } });
        const remainingThisYear = yearBalance?.remainingDays ?? 0;

        if (["ANNUAL", "CASUAL", "EMERGENCY"].includes(typedLeaveType)) {
          const paidThis = await calculateAvailablePaidLeaveDays({
            userId: employeeId,
            leaveType: typedLeaveType,
            joinDate: employee.joinDate ? new Date(employee.joinDate) : null,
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
      }
    } else {
      let balance = await prisma.leaveBalance.findUnique({ where: { userId_leaveType: { userId: employeeId, leaveType: balanceLeaveType } } });
      const remaining = balance?.remainingDays ?? 0;
      paidDays = ["ANNUAL", "CASUAL", "EMERGENCY"].includes(typedLeaveType)
        ? await calculateAvailablePaidLeaveDays({
            userId: employeeId,
            leaveType: typedLeaveType,
            joinDate: employee.joinDate ? new Date(employee.joinDate) : null,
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

    if (typedLeaveType === "UNPAID_MEDICAL") {
      const unpaidLimitError = await ensureUnpaidLeaveWithinMonthlyLimit(
        employeeId,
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

    if (typedLeaveType !== "UNPAID_MEDICAL" && !["ANNUAL", "CASUAL", "EMERGENCY"].includes(typedLeaveType) && remaining < totalDays) {
      return NextResponse.json({ error: "Insufficient leave balance." }, { status: 400 });
    }

    const action = (form.get("action") as string) || "submit";
    const isEmergencyLeave = leaveType === "EMERGENCY";
    const status = action === "save" ? "DRAFT" : isEmergencyLeave ? "APPROVED" : "PENDING";

    // Enforce restricted dates when submitting leave for staff
    const startDay = new Date(startDate);
    startDay.setHours(0, 0, 0, 0);
    const endDay = new Date(endDate);
    endDay.setHours(23, 59, 59, 999);

    const restrictedInRange = await prisma.restrictedDate.findMany({
      where: { date: { gte: startDay, lte: endDay } },
      include: { manager: { select: { role: true } } },
    });

    const hasRestrictedConflict = restrictedInRange.some((restricted) => {
      const managerRole = restricted.manager?.role ?? null;
      const isHrRestricted = managerRole !== "MANAGER";
      if (isHrRestricted) return true;

      const employeeTeamName = normalizeName(employee.departmentName ?? employee.department?.name ?? "");
      const restrictedTeamName = normalizeName(restricted.teamName);
      return employeeTeamName && restrictedTeamName && employeeTeamName === restrictedTeamName;
    });

    if (hasRestrictedConflict) {
      return NextResponse.json({ error: "Requested range includes a restricted leave date and cannot be requested." }, { status: 400 });
    }

    let isUnpaid = false;
    let childbirthNumber: number | null = null;
    if (typedLeaveType === "MATERNITY") {
      const maternityFlags = resolveMaternityFlags(employee.childbirthCount);
      isUnpaid = maternityFlags.isUnpaid;
      childbirthNumber = maternityFlags.childbirthNumber;
    }

    // Determine managerId: if actor is HR HOD, forward to super admin for review
    let assignedManagerId = session.user.id;
    if ((session.user as any).role === 'HR_HOD') {
      const superAdmin = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN', isActive: true } });
      if (superAdmin) assignedManagerId = superAdmin.id;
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

    const createdRequests = [] as Array<{ id: string; status: string }>;
    for (const requestPayload of requestsToCreate) {
      const created = await prisma.leaveRequest.create({
        data: {
          userId: employeeId,
          managerId: assignedManagerId,
          leaveType: requestPayload.leaveType,
          startDate,
          endDate,
          totalDays: requestPayload.totalDays,
          isHalfDay: Boolean(isHalfDay),
          reason: reason || null,
          medicalDocument: medicalDocPath,
          // mark this record as created by a manager so manager views can exclude their own submissions
          managerNotes: `createdByManager:true;creator:${session.user.id}${isEmergencyLeave ? ";emergencyAutoApproved:true" : ""}`,
          isUnpaid: requestPayload.isUnpaid || isUnpaid,
          childbirthNumber,
          status,
        },
      });
      createdRequests.push(created as { id: string; status: string });
    }

    if (isEmergencyLeave && status === "APPROVED") {
      // ensure balances reflect the selected leave range before deducting
      await syncLeaveBalancesForUser(prisma, employeeId, {
        joinDate: employee.joinDate,
        employmentType: employee.employmentType,
        referenceDate: startDate as any,
      });
      balance = await prisma.leaveBalance.findUnique({ where: { userId_leaveType: { userId: employeeId, leaveType: balanceLeaveType } } });

      if (balance) {
        const updatedUsedDays = (balance.usedDays ?? 0) + paidDays;
        const remainingDays = Math.max(0, balance.allocatedDays + balance.carriedForward - updatedUsedDays);
        await prisma.leaveBalance.update({
          where: { id: balance.id },
          data: { usedDays: updatedUsedDays, remainingDays },
        });
      }
    }

    if (status === "PENDING") {
      const superAdmins = await prisma.user.findMany({ where: { role: "SUPER_ADMIN", isActive: true } });
      await Promise.all(superAdmins.map((hr) => prisma.notification.create({ data: { userId: hr.id, title: `Leave request submitted by manager ${session.user.name}`, message: `A leave request was submitted for employee ${employee.name}.`, link: "/super-admin/manager/leave-approvals" } })));
      try {
        const emails = superAdmins.map((h) => h.email).filter(Boolean) as string[];
        if (emails.length > 0) {
          await sendEmail({ to: emails, subject: `Leave request submitted by ${session.user.name}`, text: `${session.user.name} submitted a leave request for employee ${employee.name}. Review: ${process.env.APP_URL || "http://localhost:3000"}/super-admin/manager/leave-approvals` });
        }
      } catch {}
    }

    try {
      revalidatePath("/super-admin/manager/leave-approvals");
      revalidatePath("/manager/dashboard");
      revalidatePath("/manager/notifications");
    } catch {}

    return NextResponse.json({ success: true, ids: createdRequests.map((created) => created.id), id: createdRequests[0]?.id ?? null, status: createdRequests[0]?.status ?? status, paidDays, unpaidDays });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || String(err) }, { status: 500 });
  }
}
