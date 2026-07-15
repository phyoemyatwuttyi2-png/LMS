import { prisma } from "@/lib/prisma";

export function getLeaveRequestDateValidationError({
  startDate,
  endDate,
  referenceDate = new Date(),
}: {
  startDate: string | Date;
  endDate: string | Date;
  referenceDate?: Date;
}): string | null {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const today = new Date(referenceDate);

  today.setHours(0, 0, 0, 0);
  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);

  if (start < today) {
    return 'Leave requests must be submitted at least one day before the leave start date.';
  }

  if (start.getTime() === today.getTime()) {
    return 'Leave requests must be submitted at least one day before the leave start date.';
  }

  if (end < start) {
    return 'End date cannot be earlier than the start date.';
  }

  return null;
}

export async function getLeaveRequestOverlapError(
  userId: string,
  startDate: Date,
  endDate: Date
): Promise<string | null> {
  const overlapping = await prisma.leaveRequest.findFirst({
    where: {
      userId,
      status: { in: ["PENDING", "APPROVED"] },
      AND: [{ startDate: { lte: endDate } }, { endDate: { gte: startDate } }],
    },
  });

  if (!overlapping) return null;

  return 'You already have a pending or approved leave request for the selected date(s). Please wait for the current request to be processed or choose different dates.';
}
