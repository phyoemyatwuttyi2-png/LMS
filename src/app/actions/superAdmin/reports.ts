"use server";

import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";
import { getApplicableLeaveTypes } from "@/lib/leaveEntitlements";
import type { RequestStatus } from "@/lib/enums";

export async function getLeaveReports(params: {
  year?: number;
  month?: number;
  departmentId?: string;
  status?: string;
}) {
  await requireSuperAdmin();

  const year = params.year ?? new Date().getFullYear();
  const start = params.month
    ? new Date(year, params.month - 1, 1)
    : new Date(year, 0, 1);
  const end = params.month
    ? new Date(year, params.month, 0, 23, 59, 59)
    : new Date(year, 11, 31, 23, 59, 59);

  const requests = await prisma.leaveRequest.findMany({
    where: {
      createdAt: { gte: start, lte: end },
      ...(params.status && params.status !== "ALL"
        ? { status: params.status as RequestStatus }
        : {}),
      ...(params.departmentId
        ? { user: { departmentId: params.departmentId } }
        : {}),
    },
    include: {
      user: {
        select: {
          name: true,
          email: true,
          department: { select: { name: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const byType = await prisma.leaveRequest.groupBy({
    by: ["leaveType"],
    where: { createdAt: { gte: start, lte: end } },
    _count: true,
  });

  const byStatus = await prisma.leaveRequest.groupBy({
    by: ["status"],
    where: { createdAt: { gte: start, lte: end } },
    _count: true,
  });

  return {
    requests: requests.map((r) => ({
      id: r.id,
      employeeName: r.user.name,
      email: r.user.email,
      department: r.user.department?.name ?? "—",
      leaveType: r.leaveType,
      status: r.status,
      startDate: r.startDate.toISOString(),
      endDate: r.endDate.toISOString(),
      totalDays: r.totalDays,
      reason: r.reason,
      createdAt: r.createdAt.toISOString(),
    })),
    analytics: {
      byType: byType.map((t) => ({ type: t.leaveType, count: t._count })),
      byStatus: byStatus.map((s) => ({ status: s.status, count: s._count })),
    },
  };
}

export async function getEmployeeLeaveHistory(userId: string) {
  await requireSuperAdmin();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      department: true,
      leaveRequests: { orderBy: { createdAt: "desc" } },
      leaveBalances: true,
      reportSubmissions: {
        orderBy: { createdAt: "desc" },
        include: { manager: { select: { name: true } } },
      },
    },
  });

  if (!user) return null;

  const applicableTypes = getApplicableLeaveTypes(user.employmentType);
  return {
    ...user,
    leaveBalances: user.leaveBalances.filter((balance) => applicableTypes.includes(balance.leaveType as any)),
  };
}

export async function getSystemActivity() {
  await requireSuperAdmin();

  const [auditLogs, notifications] = await Promise.all([
    prisma.auditLog.findMany({
      take: 30,
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { name: true, email: true, role: true } } },
    }),
    prisma.notification.findMany({
      take: 20,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { name: true } } },
    }),
  ]);

  return { auditLogs, notifications };
}

export async function getDepartmentsForFilter() {
  await requireSuperAdmin();
  return prisma.department.findMany({
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
}

export async function getEmployeesForFilter() {
  await requireSuperAdmin();
  return prisma.user.findMany({
    where: { role: { in: ["EMPLOYEE", "MANAGER", "HR_ADMIN", "HR_HOD"] } },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
}
