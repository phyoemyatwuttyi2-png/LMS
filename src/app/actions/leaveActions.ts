"use server";

import * as fs from "fs/promises";
import * as path from "path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { calculateAvailablePaidLeaveDays, calculateBusinessDays, ensureUnpaidLeaveWithinMonthlyLimit, getDeductionLeaveType } from "@/lib/leaveUtils";
import type { LeaveTypeCode } from "@/lib/enums";
import sendEmail from "@/lib/mailer";
import { getDepartmentHeadIdForUser } from "@/lib/departmentHelpers";
import { getLeaveTypeDisplayName } from "@/lib/leaveEntitlements";
import { getLeaveRequestDateValidationError, getLeaveRequestOverlapError } from "@/lib/leaveValidation";

const RequestStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
} as const;

const MAX_LEAVE_LIMITS: Record<LeaveTypeCode, number | null> = {
  CASUAL: null,
  MEDICAL: 30,
  UNPAID_MEDICAL: null,
  ANNUAL: null,
  MATERNITY: 56,
  EMERGENCY: 5,
  MARRIAGE: 3,
  EXAMINATION: 5,
  SOCIAL: 3,
  BEREAVEMENT: 3,
  SOCIAL_BEREAVEMENT: 3,
  REPLACEMENT: null,
};

export async function submitLeaveRequest(formData: FormData) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user?.email) throw new Error("Unauthenticated");

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
  });
  if (!user) throw new Error("User not found");

  // Load the user's department so we can determine the manager (head)
  const dept = user.departmentId
    ? await prisma.department.findUnique({ where: { id: user.departmentId } })
    : null;

  const leaveType = formData.get("leaveType") as LeaveTypeCode;
  const startDate = new Date(formData.get("startDate") as string);
  const endDate = new Date(formData.get("endDate") as string);
  const isHalfDay = formData.get("isHalfDay") === "true";
  const reason = (formData.get("reason") as string) ?? "";

  const dateValidationError = getLeaveRequestDateValidationError({
    startDate,
    endDate,
    referenceDate: new Date(),
  });
  if (dateValidationError) throw new Error(dateValidationError);

  const overlapError = await getLeaveRequestOverlapError(user.id, startDate, endDate);
  if (overlapError) throw new Error(overlapError);

  const totalDays = await calculateBusinessDays(startDate, endDate, isHalfDay);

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
        balanceRemaining: remaining,
      })
    : Math.min(totalDays, remaining);
  const unpaidDays = Math.max(0, totalDays - paidDays);

  if (leaveType === "UNPAID_MEDICAL") {
    const unpaidLimitError = await ensureUnpaidLeaveWithinMonthlyLimit(user.id, startDate, endDate, 30);
    if (unpaidLimitError) throw new Error(unpaidLimitError);
  } else if (unpaidDays > 30) {
    throw new Error("Unpaid leave cannot exceed 30 days in a calendar month.");
  }

  if (leaveType !== "UNPAID_MEDICAL" && !["ANNUAL", "CASUAL", "EMERGENCY"].includes(leaveType) && remaining < totalDays) {
    throw new Error("Insufficient leave balance.");
  }

  const maxLimit = MAX_LEAVE_LIMITS[leaveType];
  if (maxLimit !== null && totalDays > maxLimit) {
    throw new Error(`Maximum allowed days for ${leaveType} leave is ${maxLimit}.`);
  }

  let medicalDocument: string | null = null;
  if (leaveType === "MEDICAL") {
    const file = formData.get("medicalCertificate") as File | null;
    if (!file || !(file instanceof File) || file.size === 0) {
      throw new Error("Medical leave requests require a certificate file.");
    }
    const uploadDir = path.join(process.cwd(), "public", "uploads", "medical-certificates");
    await fs.mkdir(uploadDir, { recursive: true });
    const filename = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
    const filePath = path.join(uploadDir, filename);
    await fs.writeFile(filePath, Buffer.from(await file.arrayBuffer()));
    medicalDocument = `/uploads/medical-certificates/${filename}`;
  }

  await prisma.$transaction(async (tx) => {
    const managerId = await getDepartmentHeadIdForUser({
      departmentId: user.departmentId,
      departmentName: user.departmentName,
      userId: user.id,
    });

    const requestsToCreate: Array<{ leaveType: LeaveTypeCode; totalDays: number; isUnpaid?: boolean }> = [];
    if (paidDays > 0) {
      requestsToCreate.push({ leaveType, totalDays: paidDays, isUnpaid: false });
    }
    if (unpaidDays > 0) {
      requestsToCreate.push({ leaveType: "UNPAID_MEDICAL", totalDays: unpaidDays, isUnpaid: true });
    }

    for (const requestPayload of requestsToCreate) {
      await tx.leaveRequest.create({
        data: {
          userId: user.id,
          leaveType: requestPayload.leaveType,
          startDate,
          endDate,
          totalDays: requestPayload.totalDays,
          isHalfDay,
          status: RequestStatus.PENDING,
          managerId,
          reason,
          medicalDocument,
          isUnpaid: requestPayload.isUnpaid ?? false,
        },
      });
    }

    await tx.notification.create({
      data: {
        userId: user.id,
        title: "Leave request submitted",
        message: `Your ${getLeaveTypeDisplayName(leaveType)} leave request is pending approval.`,
      },
    });
    // Send email to the department manager only.
    try {
      if (!managerId) {
        throw new Error("Unable to locate your department manager. Please contact HR.");
      }
      const manager = await prisma.user.findUnique({ where: { id: managerId } });
      if (manager?.email) {
        await sendEmail({
          to: manager.email,
          subject: `Leave request from ${user.name}`,
          text: `${user.name} submitted a ${getLeaveTypeDisplayName(leaveType)} leave request (${totalDays} day(s)) starting ${startDate.toDateString()}.`,
        });
      }
    } catch {
      /* best-effort */
    }
  });
}
