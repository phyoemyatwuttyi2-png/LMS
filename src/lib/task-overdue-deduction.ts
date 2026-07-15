import { prisma } from "@/lib/prisma";

const OVERDUE_TASK_DEDUCTION_AMOUNT = 10000;

export async function getTaskOverdueDeductionsByUser(
  userIds: string[],
  periodStart: Date,
  periodEnd: Date,
): Promise<Record<string, number>> {
  if (!userIds?.length) return {};

  const now = new Date();
  const tasks = await prisma.task.findMany({
    where: {
      AND: [
        { dueDate: { gte: periodStart, lt: periodEnd } },
        { dueDate: { lt: now } },
      ],
      NOT: [{ status: "COMPLETED" }, { status: "EXTENSION_REQUESTED" }],
      assignees: { some: { userId: { in: userIds } } },
    },
    select: {
      assignees: { select: { userId: true } },
    },
  });

  const counts: Record<string, number> = {};
  for (const task of tasks) {
    for (const assignee of task.assignees) {
      if (!userIds.includes(assignee.userId)) continue;
      counts[assignee.userId] = (counts[assignee.userId] ?? 0) + 1;
    }
  }

  const deductions: Record<string, number> = {};
  for (const userId of Object.keys(counts)) {
    deductions[userId] = counts[userId] * OVERDUE_TASK_DEDUCTION_AMOUNT;
  }

  return deductions;
}
