"use server";

import fs from "fs/promises";
import path from "path";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { calculateBusinessDays } from "@/lib/leaveUtils";
import { getLeaveTypeDisplayName } from "@/lib/leaveEntitlements";
import { LeaveTypeCode } from "@/lib/enums";
import { revalidatePath } from "next/cache";
import { getLeaveRequestDateValidationError, getLeaveRequestOverlapError } from "@/lib/leaveValidation";

export async function submitLeaveRequest(formData: FormData) {
  try {
    const session = (await getServerSession(authOptions as any)) as any;
    if (!session?.user?.email) return { error: "Unauthenticated" };

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });
    if (!user) return { error: "User not found" };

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
    if (dateValidationError) return { error: dateValidationError };

    const overlapError = await getLeaveRequestOverlapError(user.id, startDate, endDate);
    if (overlapError) return { error: overlapError };

    const totalDays = await calculateBusinessDays(startDate, endDate, isHalfDay);
    
    const balance = await prisma.leaveBalance.findUnique({
      where: { userId_leaveType: { userId: user.id, leaveType } },
    });

    if (!balance || balance.remainingDays < totalDays) {
      return { error: "Insufficient leave balance." };
    }

    let medicalDocument: string | null = null;
    if (leaveType === "MEDICAL") {
      const file = formData.get("medicalCertificate") as File | null;
      if (file && file.size > 0) {
        const uploadDir = path.join(process.cwd(), "public", "uploads", "medical-certificates");
        await fs.mkdir(uploadDir, { recursive: true });
        const safeFilename = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
        await fs.writeFile(path.join(uploadDir, safeFilename), Buffer.from(await file.arrayBuffer()));
        medicalDocument = `/uploads/medical-certificates/${safeFilename}`;
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      // Resolve department and manager
      const department = user.departmentId ? await tx.department.findUnique({ where: { id: user.departmentId } }) : null;
      const managerId = department?.headId ?? null;
      if (!managerId) {
        throw new Error("Unable to locate your department manager. Please contact HR.");
      }
      const createdRequest = await tx.leaveRequest.create({
        data: {
          userId: user.id,
          managerId,
          leaveType,
          startDate,
          endDate,
          totalDays,
          isHalfDay,
          status: "PENDING",
          reason,
          medicalDocument,
        },
      });

      await tx.notification.create({
        data: {
          title: "New Leave Request",
          message: `${user.name} has submitted a ${getLeaveTypeDisplayName(leaveType)} leave request.`,
          userId: managerId,
          link: "/manager/approvals",
        },
      });

      return createdRequest;
    });

    revalidatePath("/staff/leave");
    // Revalidate manager views so Approvals and Dashboard reflect the new pending request
    try {
      revalidatePath(`/manager/approvals`);
      revalidatePath(`/manager/dashboard`);
      revalidatePath(`/manager`);
      revalidatePath(`/manager/notifications`);
    } catch {}
    return { success: true, data: result };

  } catch (error) {
    console.error("Leave submission error:", error);
    return { error: "Submission failed." };
  }
}