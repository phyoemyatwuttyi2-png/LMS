// src/app/actions/leaveActions.ts

import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { getServerSession } from "next-auth";
import { PrismaClient, RequestStatus, LeaveType } from "@prisma/client";
import { calculateBusinessDays } from "@/src/lib/leaveUtils";

// Singleton Prisma client (same pattern as in utils)
let prisma: PrismaClient;
if (process.env.NODE_ENV === "production") {
  prisma = new PrismaClient();
} else {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const globalAny: any = global;
  if (!globalAny.__prisma) {
    globalAny.__prisma = new PrismaClient();
  }
  prisma = globalAny.__prisma;
}

/**
 * Next.js Server Action – submitLeaveRequest
 *
 * Expects a FormData object with the following fields:
 *   - leaveType ("CASUAL"|"MEDICAL"|"EARNED")
 *   - startDate (ISO string)
 *   - endDate   (ISO string)
 *   - isHalfDay ("true"|"false")
 *   - reason    (optional string)
 */
export async function submitLeaveRequest(formData: FormData) {
  "use server";

  // 1️⃣ Authenticate user
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    throw new Error("Unauthenticated");
  }

  const user = await prisma.user.findUnique({
    where: { email: session.user.email as string },
  });
  if (!user) throw new Error("User not found");

  // 2️⃣ Parse and validate input
  const leaveType = formData.get("leaveType") as LeaveType;
  const startDateStr = formData.get("startDate") as string;
  const endDateStr = formData.get("endDate") as string;
  const isHalfDay = formData.get("isHalfDay") === "true";
  const reason = (formData.get("reason") as string) ?? "";

  const startDate = new Date(startDateStr);
  const endDate = new Date(endDateStr);
  const now = new Date();
  now.setHours(0, 0, 0, 0); // compare only date part

  if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
    throw new Error("Invalid date format");
  }
  if (startDate < now) {
    throw new Error("Start date cannot be in the past");
  }
  if (endDate < startDate) {
    throw new Error("End date must be on or after start date");
  }

  // 3️⃣ Overlap check (PENDING or APPROVED requests overlap)
  const overlapping = await prisma.leaveRequest.findFirst({
    where: {
      userId: user.id,
      status: { in: [RequestStatus.PENDING, RequestStatus.APPROVED] },
      AND: [
        { startDate: { lte: endDate } },
        { endDate: { gte: startDate } },
      ],
    },
  });
  if (overlapping) {
    throw new Error("You already have a pending/approved request that overlaps this period.");
  }

  // 4️⃣ Calculate business days using utility
  const totalDays = await calculateBusinessDays(startDate, endDate, isHalfDay);

  // 5️⃣ Balance verification
  const balance = await prisma.leaveBalance.findUnique({
    where: {
      userId_leaveType: {
        userId: user.id,
        leaveType: leaveType,
      },
    },
  });
  if (!balance) {
    throw new Error(`Leave balance for ${leaveType} not configured.`);
  }
  if (balance.remainingDays < totalDays) {
    throw new Error("Insufficient leave balance.");
  }

  // 6️⃣ Transaction – create request and optionally decrement balance atomically
  await prisma.$transaction(async (tx) => {
    await tx.leaveRequest.create({
      data: {
        userId: user.id,
        leaveType: leaveType,
        startDate,
        endDate,
        isHalfDay,
        status: RequestStatus.PENDING,
        reason,
        managerNotes: "",
      },
    });

    // Update balance (reduce remainingDays, increase usedDays)
    await tx.leaveBalance.update({
      where: {
        userId_leaveType: {
          userId: user.id,
          leaveType: leaveType,
        },
      },
      data: {
        usedDays: { increment: totalDays },
        remainingDays: { decrement: totalDays },
      },
    });
  });

  return { success: true, message: "Leave request submitted successfully" };
}
