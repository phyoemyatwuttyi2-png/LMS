"use server";

import fs from "fs/promises";
import path from "path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { calculateAvailablePaidLeaveDays, calculateBusinessDays, getDeductionLeaveType } from "@/lib/leaveUtils";
import { normalizeEmploymentType, syncLeaveBalancesForUser } from "@/lib/leaveEntitlements";
import sendEmail from "@/lib/mailer";
import { revalidatePath } from "next/cache";

export async function createUnrequestedLeave(...args: any[]): Promise<void> {
  // Support both server-component form action signature (formData)
  // and client `useFormState` call signature (prevState, formData)
  const maybeFormData = args.length === 1 ? args[0] : args[1];
  const formData: FormData = maybeFormData;

  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== "MANAGER") throw new Error("Unauthorized");

  if (!formData || typeof formData.get !== "function") throw new Error("Invalid form data");

  const employeeId = formData.get("employeeId") as string;
  const leaveType = formData.get("leaveType") as string;
  const dateStr = formData.get("date") as string;
  const reason = (formData.get("reason") as string) ?? "";

  const employee = await prisma.user.findUnique({ where: { id: employeeId } });
  if (!employee) throw new Error("Employee not found");

  const empTypeNorm = normalizeEmploymentType(employee.employmentType).toLowerCase();
  const restricted = empTypeNorm === "probation" || empTypeNorm === "intern";
  if (restricted) {
    throw new Error("Probation and intern employees may only be assigned unpaid leave.");
  }

  const allowedTypes = ["EMERGENCY", "CASUAL"];
  if (!allowedTypes.includes(leaveType)) {
    throw new Error("Leave type must be Emergency or Casual for this record.");
  }

  const date = new Date(dateStr);
  date.setHours(0, 0, 0, 0);

  const totalDays = await calculateBusinessDays(date, date, false);

  // handle supporting documents (multiple)
  let docPath: string | null = null;
  const rawMulti = (formData.getAll("supportingDocuments[]") as File[]) || [];
  const rawSingle = (formData.get("supportingDocument") as File | null) || null;
  const files: File[] = rawMulti.length > 0 ? rawMulti : rawSingle ? [rawSingle] : [];
  if (files.length > 0) {
    const uploadDir = path.join(process.cwd(), "public", "uploads", "unrequested");
    await fs.mkdir(uploadDir, { recursive: true });
    const saved: string[] = [];
    for (const f of files) {
      const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${f.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
      await fs.writeFile(path.join(uploadDir, filename), Buffer.from(await f.arrayBuffer()));
      saved.push(`/uploads/unrequested/${filename}`);
    }
    docPath = saved.length === 1 ? saved[0] : JSON.stringify(saved);
  }

  const balanceLeaveType = getDeductionLeaveType(leaveType);
  let balance = await prisma.leaveBalance.findUnique({ where: { userId_leaveType: { userId: employee.id, leaveType: balanceLeaveType } } });
  const remaining = balance?.remainingDays ?? 0;
  const paidDays = ["EMERGENCY", "CASUAL"].includes(leaveType)
    ? await calculateAvailablePaidLeaveDays({
        userId: employee.id,
        leaveType,
        joinDate: employee.joinDate ? new Date(employee.joinDate) : null,
        startDate: date,
        endDate: date,
        isHalfDay: false,
        balanceRemaining: remaining,
      })
    : Math.min(totalDays, remaining);
  const unpaidDays = Math.max(0, totalDays - paidDays);

  const isEmergencyLeave = leaveType === "EMERGENCY";
  const status = isEmergencyLeave ? "APPROVED" : "PENDING";
  const approvalData = isEmergencyLeave
    ? { reviewedBy: session.user.id, reviewedAt: new Date() }
    : {};

  const requestsToCreate = [] as Array<{
    leaveType: string;
    totalDays: number;
    isUnpaid: boolean;
  }>;

  if (paidDays > 0) {
    requestsToCreate.push({ leaveType, totalDays: paidDays, isUnpaid: false });
  }
  if (unpaidDays > 0) {
    requestsToCreate.push({ leaveType: "UNPAID_MEDICAL", totalDays: unpaidDays, isUnpaid: true });
  }

  for (const requestPayload of requestsToCreate) {
    await prisma.leaveRequest.create({
      data: {
        userId: employee.id,
        leaveType: requestPayload.leaveType,
        startDate: date,
        endDate: date,
        totalDays: requestPayload.totalDays,
        isHalfDay: false,
        status,
        reason,
        medicalDocument: docPath,
        managerId: session.user.id,
        managerNotes: `unrequested:true;managerId:${session.user.id};createdByManager:true${isEmergencyLeave ? ";approvedByManager:true" : ""}`,
        ...approvalData,
        isUnpaid: requestPayload.isUnpaid,
      },
    });
  }

  if (isEmergencyLeave && paidDays > 0) {
    const yearStart = new Date(date.getFullYear(), 0, 1);
    if (!balance) {
      await syncLeaveBalancesForUser(prisma, employee.id, {
        joinDate: employee.joinDate,
        employmentType: employee.employmentType,
        referenceDate: yearStart as any,
      });
      balance = await prisma.leaveBalance.findUnique({ where: { userId_leaveType: { userId: employee.id, leaveType: balanceLeaveType } } });
    } else {
      // ensure the stored balance corresponds to the request year
      await syncLeaveBalancesForUser(prisma, employee.id, {
        joinDate: employee.joinDate,
        employmentType: employee.employmentType,
        referenceDate: yearStart as any,
      });
      balance = await prisma.leaveBalance.findUnique({ where: { userId_leaveType: { userId: employee.id, leaveType: balanceLeaveType } } });
    }

    if (balance) {
      const updatedUsedDays = (balance.usedDays ?? 0) + paidDays;
      const remainingDays = Math.max(0, balance.allocatedDays + balance.carriedForward - updatedUsedDays);
      await prisma.leaveBalance.update({
        where: { id: balance.id },
        data: { usedDays: updatedUsedDays, remainingDays },
      });
    }
  }

  const shouldNotifyHr = !isEmergencyLeave;
  const hrHods = shouldNotifyHr
    ? await prisma.user.findMany({
        where: {
          isActive: true,
          OR: [
            { role: "HR_HOD" },
            { position: { contains: "hr hod" } },
            { position: { contains: "hr head" } },
          ],
        },
        orderBy: { createdAt: "asc" },
      })
    : [];

  const hrRecipients = shouldNotifyHr
    ? hrHods.length
      ? hrHods
      : await prisma.user.findMany({
          where: {
            isActive: true,
            OR: [{ role: "HR_ADMIN" }, { role: "SUPER_ADMIN" }],
          },
          orderBy: { createdAt: "asc" },
        })
    : [];

  const notificationLink = "/hr-admin/approvals";
  await Promise.all(
    hrRecipients.map((hod) =>
      prisma.notification.create({
        data: {
          userId: hod.id,
          title: `Emergency leave submitted by ${session.user.name}`,
          message: `${session.user.name} submitted an emergency leave record for ${employee.name}. Review it here.`,
          link: notificationLink,
        },
      })
    )
  );

  try {
    const emails = hrRecipients.map((hod) => hod.email).filter(Boolean) as string[];
    if (emails.length > 0) {
      await sendEmail({
        to: emails,
        subject: `Emergency leave submitted by ${session.user.name}`,
        text: `${session.user.name} submitted an emergency leave record for ${employee.name}. Review: ${process.env.APP_URL || "http://localhost:3000"}${notificationLink}`,
      });
    }
  } catch (err) {
    console.error("Failed to send HOD email notification", err);
  }

  try {
    revalidatePath("/hr-admin/approvals");
    revalidatePath("/hr-admin/notifications");
  } catch {}
}
