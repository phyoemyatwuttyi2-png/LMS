"use server";

import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";
const RequestStatus = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
} as const;

export async function getDashboardStats() {
  await requireSuperAdmin();

  const [
    totalStaff,
    totalHrAdmins,
    pendingLeaves,
    approvedLeaves,
    departments,
    recentLeaves,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "EMPLOYEE", isActive: true } }),
    prisma.user.count({ where: { role: "HR_ADMIN" } }),
    prisma.leaveRequest.count({ where: { status: RequestStatus.PENDING } }),
    prisma.leaveRequest.count({ where: { status: RequestStatus.APPROVED } }),
    prisma.department.findMany({
      orderBy: { name: "asc" },
    }),
    prisma.leaveRequest.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { name: true, department: { select: { name: true } } } },
      },
    }),
  ]);

  return {
    totalStaff,
    totalHrAdmins,
    pendingLeaves,
    approvedLeaves,
    departmentCount: departments.length,
    recentLeaves: recentLeaves.map((l) => ({
      id: l.id,
      employeeName: l.user.name,
      department: l.user.department?.name ?? "—",
      leaveType: l.leaveType,
      status: l.status,
      startDate: l.startDate.toISOString(),
      endDate: l.endDate.toISOString(),
      createdAt: l.createdAt.toISOString(),
    })),
  };
}

async function getMonthlyLeaveStats() {
  const now = new Date();
  const months: { month: string; pending: number; approved: number; rejected: number }[] = [];

  for (let i = 5; i >= 0; i--) {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59);

    const [pending, approved, rejected] = await Promise.all([
      prisma.leaveRequest.count({
        where: { createdAt: { gte: start, lte: end }, status: RequestStatus.PENDING },
      }),
      prisma.leaveRequest.count({
        where: { createdAt: { gte: start, lte: end }, status: RequestStatus.APPROVED },
      }),
      prisma.leaveRequest.count({
        where: { createdAt: { gte: start, lte: end }, status: RequestStatus.REJECTED },
      }),
    ]);

    months.push({
      month: start.toLocaleString("en", { month: "short" }),
      pending,
      approved,
      rejected,
    });
  }

  return months;
}
