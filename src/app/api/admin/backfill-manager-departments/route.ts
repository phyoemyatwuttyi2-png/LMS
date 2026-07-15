import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";

export async function POST(req: Request) {
  await requireSuperAdmin();

  // Backfill 1: For users with departmentId but missing departmentName, copy from Department
  const usersMissingDeptName = await prisma.user.findMany({ where: { departmentId: { not: null }, OR: [{ departmentName: null }, { departmentName: "" }] } });
  let updatedFromDeptName = 0;
  for (const u of usersMissingDeptName) {
    const dept = u.departmentId ? await prisma.department.findUnique({ where: { id: u.departmentId } }) : null;
    if (dept) {
      await prisma.user.update({ where: { id: u.id }, data: { departmentName: dept.name } });
      await prisma.employeeRecord.updateMany({ where: { employeeId: u.employeeId }, data: { departmentName: dept.name } });
      updatedFromDeptName += 1;
    }
  }

  // Backfill 2: For managers who have no departmentId but are department heads (department.headId == user.id), assign departmentId + departmentName
  const managerHeads = await prisma.user.findMany({ where: { role: "MANAGER" } });
  let updatedHeadAssignments = 0;
  for (const m of managerHeads) {
    if (m.departmentId) continue; // already has department
    const dept = await prisma.department.findFirst({ where: { headId: m.id } });
    if (dept) {
      await prisma.user.update({ where: { id: m.id }, data: { departmentId: dept.id, departmentName: dept.name } });
      await prisma.employeeRecord.updateMany({ where: { employeeId: m.employeeId }, data: { departmentName: dept.name } });
      updatedHeadAssignments += 1;
    }
  }

  // Backfill 3: For users with departmentName set but missing departmentId, resolve by name match
  const usersWithDeptNameOnly = await prisma.user.findMany({ where: { departmentId: null, departmentName: { not: null } } });
  let updatedDeptIdFromName = 0;
  for (const u of usersWithDeptNameOnly) {
    if (!u.departmentName) continue;
    const dept = await prisma.department.findFirst({ where: { name: u.departmentName } });
    if (dept) {
      await prisma.user.update({ where: { id: u.id }, data: { departmentId: dept.id } });
      await prisma.employeeRecord.updateMany({ where: { employeeId: u.employeeId }, data: { departmentName: dept.name } });
      updatedDeptIdFromName += 1;
    }
  }

  return NextResponse.json({ updatedFromDeptName, updatedHeadAssignments, updatedDeptIdFromName });
}
