import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";

export async function POST(req: Request) {
  await requireSuperAdmin();

  // Remove or flag orphaned references that cause inconsistent counts
  // 1. Find users whose departmentId points to a non-existent department -> nullify departmentId and departmentName
  const usersWithInvalidDept = await prisma.user.findMany({ where: { departmentId: { not: null } } });
  let fixedUsers = 0;
  for (const u of usersWithInvalidDept) {
    if (!u.departmentId) continue;
    const dept = await prisma.department.findUnique({ where: { id: u.departmentId } });
    if (!dept) {
      await prisma.user.update({ where: { id: u.id }, data: { departmentId: null, departmentName: null } });
      await prisma.employeeRecord.updateMany({ where: { employeeId: u.employeeId }, data: { departmentName: null } });
      fixedUsers += 1;
    }
  }

  // 2. Find leaveRequests with missing users -> delete (orphaned leave requests)
  const orphanLeaves = await prisma.leaveRequest.findMany();
  let removedLeaves = 0;
  for (const lr of orphanLeaves) {
    const u = await prisma.user.findUnique({ where: { id: lr.userId } });
    if (!u) {
      await prisma.leaveRequest.delete({ where: { id: lr.id } });
      removedLeaves += 1;
    }
  }

  // 3. Remove report submissions with missing user
  const orphanReports = await prisma.reportSubmission.findMany();
  let removedReports = 0;
  for (const r of orphanReports) {
    const u = await prisma.user.findUnique({ where: { id: r.userId } });
    if (!u) {
      await prisma.reportSubmission.delete({ where: { id: r.id } });
      removedReports += 1;
    }
  }

  return NextResponse.json({ fixedUsers, removedLeaves, removedReports });
}
