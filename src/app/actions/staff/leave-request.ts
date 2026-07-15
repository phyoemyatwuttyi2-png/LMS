"use server";

import fs from "fs/promises";
import path from "path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { getDepartmentHeadIdForUser } from "@/lib/departmentHelpers";
import { getLeaveTypeDisplayName } from "@/lib/leaveEntitlements";
import { calculateAvailablePaidLeaveDays, calculateBusinessDays, ensureUnpaidLeaveWithinMonthlyLimit, getDeductionLeaveType, isGregorianPublicHoliday } from "@/lib/leaveUtils";
import type { LeaveTypeCode } from "@/lib/enums";
import { revalidatePath } from "next/cache";
import { getLeaveRequestDateValidationError, getLeaveRequestOverlapError } from "@/lib/leaveValidation";

const RequestStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
} as const;

export async function submitLeaveRequest(formData: FormData) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user?.email) throw new Error("Unauthenticated");

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
  });
  if (!user) throw new Error("User not found");

  // Parse fields
  const leaveType = formData.get("leaveType") as LeaveTypeCode;
  const startDate = new Date(formData.get("startDate") as string);
  const endDate = new Date(formData.get("endDate") as string);
  const isHalfDay = formData.get("isHalfDay") === "true";
  const startHalf = (formData.get("startHalf") as string) || null;
  const endHalf = (formData.get("endHalf") as string) || null;
  const reason = (formData.get("reason") as string) ?? "";

  // Validation
  
  const dateValidationError = getLeaveRequestDateValidationError({
    startDate,
    endDate,
    referenceDate: new Date(),
  });
  if (dateValidationError) throw new Error(dateValidationError);

  const overlapError = await getLeaveRequestOverlapError(user.id, startDate, endDate);
  if (overlapError) throw new Error(overlapError);

  // Server-side: block requests that include company holidays or restricted dates
  const startDay = new Date(startDate);
  startDay.setHours(0, 0, 0, 0);
  const endDay = new Date(endDate);
  endDay.setHours(23, 59, 59, 999);

  const current = new Date(startDay);
  while (current <= endDay) {
    const dayOfWeek = current.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    if (!isWeekend) {
      const isDbHoliday = await prisma.companyHoliday.findFirst({
        where: { date: new Date(current.getFullYear(), current.getMonth(), current.getDate()) }
      });
      const isGregorianHoliday = isGregorianPublicHoliday(current);
      if (isDbHoliday || isGregorianHoliday) {
        throw new Error("Requested range includes a company public holiday and cannot be requested.");
      }
    }
    current.setDate(current.getDate() + 1);
  }

  const restrictedInRange = await prisma.restrictedDate.findMany({
    where: { date: { gte: startDay, lte: endDay } },
    include: { manager: { select: { role: true } } },
  });

  const hasRestrictedConflict = restrictedInRange.some((restricted) => {
    const managerRole = restricted.manager?.role ?? null;
    const isHrRestricted = managerRole !== "MANAGER";
    if (isHrRestricted) return true;

    // Manager-created restricted dates only apply to staff in the same department.
    if (user.role === "EMPLOYEE" && user.departmentName && restricted.teamName === user.departmentName) {
      return true;
    }

    return false;
  });

  if (hasRestrictedConflict) {
    throw new Error("Requested range includes a restricted leave date and cannot be requested.");
  }

  const totalDays = await calculateBusinessDays(startDate, endDate, isHalfDay, startHalf as any, endHalf as any);

  // Check Balance
  const balanceLeaveType = getDeductionLeaveType(leaveType);
  const balance = await prisma.leaveBalance.findUnique({
    where: { userId_leaveType: { userId: user.id, leaveType: balanceLeaveType } },
  });
  const remaining = balance?.remainingDays ?? 0;
  const paidDays = ["ANNUAL", "CASUAL", "EMERGENCY"].includes(leaveType)
    ? await calculateAvailablePaidLeaveDays({
        userId: user.id,
        leaveType,
        joinDate: user.joinDate ? new Date(user.joinDate) : null,
        startDate,
        endDate,
        isHalfDay,
        startHalf: startHalf as any,
        endHalf: endHalf as any,
        balanceRemaining: remaining,
      })
    : Math.min(totalDays, remaining);
  const unpaidDays = Math.max(0, totalDays - paidDays);

  if (leaveType === "UNPAID_MEDICAL" || unpaidDays > 0) {
    const unpaidLimitError = await ensureUnpaidLeaveWithinMonthlyLimit(user.id, startDate, endDate, 30, startHalf as any, endHalf as any);
    if (unpaidLimitError) throw new Error(unpaidLimitError);
  }

  if (leaveType !== "UNPAID_MEDICAL" && !["ANNUAL", "CASUAL", "EMERGENCY"].includes(leaveType) && remaining < totalDays) {
    throw new Error("Insufficient leave balance.");
  }

  // Handle Medical File Upload
  let medicalDocument: string | null = null;
  if (leaveType === "MEDICAL") {
    const file = (formData.get("medicalCertificate") || formData.get("medicalDocument")) as File | null;
    if (!file || !(file instanceof File) || file.size === 0) {
      throw new Error("Medical leave requests require a certificate file.");
    }

    // Server-side validation
    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
    const ALLOWED_TYPES = ["application/pdf", "image/png", "image/jpeg"];
    const fileType = (file as any).type || (file.name && file.name.endsWith('.pdf') ? 'application/pdf' : '');
    if (!ALLOWED_TYPES.includes(fileType)) {
      throw new Error('Invalid file type. Allowed: PDF, PNG, JPG/JPEG.');
    }
    if (file.size > MAX_FILE_SIZE) {
      throw new Error('File is too large. Maximum allowed size is 5MB.');
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads", "medical-certificates");
    await fs.mkdir(uploadDir, { recursive: true });

    const safeFilename = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
    const tempFilename = `${safeFilename}.tmp`;
    const tempPath = path.join(uploadDir, tempFilename);
    const finalPath = path.join(uploadDir, safeFilename);

    try {
      await fs.writeFile(tempPath, Buffer.from(await file.arrayBuffer()));
      await fs.rename(tempPath, finalPath);
      medicalDocument = `/uploads/medical-certificates/${safeFilename}`;
    } catch (e) {
      try { await fs.unlink(tempPath); } catch (_) { }
      throw e;
    }

    // cleanup stale temp files older than 1 hour
    (async function cleanupOldTemps() {
      try {
        const files = await fs.readdir(uploadDir);
        const cutoff = Date.now() - 1000 * 60 * 60;
        await Promise.all(files.map(async (f) => {
          if (!f.endsWith('.tmp')) return;
          const fp = path.join(uploadDir, f);
          try {
            const st = await fs.stat(fp);
            if (st.mtimeMs < cutoff) {
              await fs.unlink(fp);
            }
          } catch (e) { }
        }));
      } catch (e) { }
    })();
  }

  // Execute Database Transaction
  return await prisma.$transaction(async (tx) => {
    // Resolve department manager (head) using the user's actual department data.
    const managerId = await getDepartmentHeadIdForUser({
      departmentId: user.departmentId,
      departmentName: user.departmentName,
      userId: user.id,
    });

    if (!managerId) {
      throw new Error("Unable to locate your department manager. Please contact HR.");
    }

    const requestsToCreate: Array<{ leaveType: LeaveTypeCode; totalDays: number; isUnpaid?: boolean }> = [];
    if (paidDays > 0) {
      requestsToCreate.push({ leaveType, totalDays: paidDays, isUnpaid: false });
    }
    if (unpaidDays > 0) {
      requestsToCreate.push({ leaveType: "UNPAID_MEDICAL", totalDays: unpaidDays, isUnpaid: true });
    }

    const createdRequests = [] as any[];
    for (const payload of requestsToCreate) {
      const created = await tx.leaveRequest.create({
        data: {
          userId: user.id,
          managerId,
          leaveType: payload.leaveType,
          startDate,
          endDate,
          totalDays: payload.totalDays,
          isHalfDay: payload.totalDays === 0.5 ? true : isHalfDay,
          managerNotes: `${startHalf ? `startHalf:${startHalf};` : ""}${endHalf ? `endHalf:${endHalf};` : ""}`,
          status: RequestStatus.PENDING,
          reason,
          medicalDocument,
          isUnpaid: payload.isUnpaid ?? false,
        },
      });
      createdRequests.push(created);
    }

    // 2. Notify the department manager only
    if (managerId !== user.id) {
      await tx.notification.create({
        data: {
          title: "New Leave Request",
          message: `${user.name} has submitted a ${getLeaveTypeDisplayName(leaveType)} leave request.`,
          userId: managerId,
          link: "/manager/approvals",
        },
      });
    }

    revalidatePath("/staff/leave");
    return { success: true, request };
  });
}

export async function cancelLeaveRequest(requestId: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) throw new Error("Unauthenticated");

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
  });
  if (!user) throw new Error("User not found");

  const request = await prisma.leaveRequest.findUnique({
    where: { id: requestId },
  });

  if (!request) throw new Error("Request not found");
  if (request.userId !== user.id) throw new Error("Unauthorized");
  if (request.status !== "PENDING") {
    throw new Error("Only pending requests can be cancelled.");
  }

  await prisma.leaveRequest.delete({
    where: { id: requestId },
  });

  revalidatePath("/staff/dashboard");
  revalidatePath("/staff/leave");
  return { success: true };
}