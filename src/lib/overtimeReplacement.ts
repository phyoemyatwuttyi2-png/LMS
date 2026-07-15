import type { Prisma } from "@prisma/client";

export async function grantReplacementLeaveCredit(
  tx: Prisma.TransactionClient,
  overtimeId: string,
  creditDays = 1
) {
  const overtime = await tx.overtimeSchedule.findUnique({ where: { id: overtimeId } });
  if (!overtime) throw new Error("Overtime record not found.");
  if (overtime.replacementCreditGranted) return;

  const existingBalance = await tx.leaveBalance.findUnique({
    where: { userId_leaveType: { userId: overtime.userId, leaveType: "REPLACEMENT" } },
  });

  if (existingBalance) {
    await tx.leaveBalance.update({
      where: { id: existingBalance.id },
      data: {
        allocatedDays: existingBalance.allocatedDays + creditDays,
        remainingDays: existingBalance.remainingDays + creditDays,
      },
    });
  } else {
    await tx.leaveBalance.create({
      data: {
        userId: overtime.userId,
        leaveType: "REPLACEMENT",
        allocatedDays: creditDays,
        usedDays: 0,
        remainingDays: creditDays,
        carriedForward: 0,
      },
    });
  }

  await tx.overtimeSchedule.update({
    where: { id: overtimeId },
    data: {
      replacementCreditGranted: true,
      replacementCreditGrantedAt: new Date(),
    },
  });
}
