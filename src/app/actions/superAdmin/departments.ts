"use server";

import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";
import type { DepartmentStatus } from "@/lib/enums";
import { revalidatePath } from "next/cache";

export async function getDepartments(search?: string, status?: string) {
  await requireSuperAdmin();

  return prisma.department.findMany({
    where: {
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { code: { contains: search } },
            ],
          }
        : {}),
      ...(status && status !== "ALL" ? { status: status as DepartmentStatus } : {}),
    },
    include: {
      head: { select: { id: true, name: true, email: true } },
      _count: { select: { staff: true } },
      staff: {
        select: { id: true, name: true, email: true, role: true, isActive: true },
        orderBy: { name: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });
}

export async function getDepartmentHeadCandidates() {
  await requireSuperAdmin();
  return prisma.user.findMany({
    where: { role: { in: ["EMPLOYEE", "HR_ADMIN"] }, isActive: true },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
}

export async function createDepartment(formData: FormData) {
  const session = await requireSuperAdmin();

  const name = (formData.get("name") as string)?.trim();
  const code = (formData.get("code") as string)?.trim().toUpperCase();
  const description = (formData.get("description") as string)?.trim() || null;
  const headId = (formData.get("headId") as string) || null;

  if (!name || !code) throw new Error("Name and code are required");

  const dept = await prisma.department.create({
    data: { name, code, description, headId: headId || undefined },
  });

  if (headId) {
    const newHead = await prisma.user.findUnique({ where: { id: headId } });
    if (newHead) {
      await prisma.user.update({
        where: { id: headId },
        data: { role: "MANAGER", departmentId: dept.id, departmentName: name },
      });
      await prisma.employeeRecord.updateMany({
        where: { employeeId: newHead.employeeId },
        data: { role: "MANAGER", departmentName: name },
      });
    }
  }

  // Backfill any existing users who have a matching departmentName but no departmentId
  await prisma.user.updateMany({
    where: { departmentId: null, departmentName: name },
    data: { departmentId: dept.id },
  });

  await createAuditLog({
    actorId: session.user.id,
    action: "CREATE",
    entityType: "Department",
    entityId: dept.id,
    details: `Created department: ${name}`,
  });

  revalidatePath("/super-admin/departments");
  revalidatePath("/super-admin/dashboard");
  // return the created department with useful relations for client to update UI immediately
  const created = await prisma.department.findUnique({
    where: { id: dept.id },
    include: { head: { select: { id: true, name: true, email: true } }, _count: { select: { staff: true } } },
  });
  return created;
}

export async function updateDepartment(formData: FormData) {
  const session = await requireSuperAdmin();

  const id = formData.get("id") as string;
  const name = (formData.get("name") as string)?.trim();
  const description = (formData.get("description") as string)?.trim() || null;
  const headId = (formData.get("headId") as string) || null;
  const status = formData.get("status") as DepartmentStatus;

  if (!id || !name) throw new Error("Invalid department data");

  const currentDept = await prisma.department.findUnique({
    where: { id },
  });
  const oldHeadId = currentDept?.headId;

  await prisma.department.update({
    where: { id },
    data: {
      name,
      description,
      headId: headId || null,
      status: status || "ACTIVE",
    },
  });

  if (oldHeadId !== headId) {
    if (oldHeadId) {
      const oldHead = await prisma.user.findUnique({ where: { id: oldHeadId } });
      if (oldHead && oldHead.role === "MANAGER") {
        await prisma.user.update({
          where: { id: oldHeadId },
          data: { role: "EMPLOYEE", departmentId: null, departmentName: null },
        });
        await prisma.employeeRecord.updateMany({
          where: { employeeId: oldHead.employeeId },
          data: { role: "EMPLOYEE", departmentName: null },
        });
      }
    }
    if (headId) {
      const newHead = await prisma.user.findUnique({ where: { id: headId } });
      if (newHead) {
        await prisma.user.update({
          where: { id: headId },
          data: { role: "MANAGER", departmentId: id, departmentName: name },
        });
        await prisma.employeeRecord.updateMany({
          where: { employeeId: newHead.employeeId },
          data: { role: "MANAGER", departmentName: name },
        });
      }
    }
  }

  await createAuditLog({
    actorId: session.user.id,
    action: "UPDATE",
    entityType: "Department",
    entityId: id,
    details: `Updated department: ${name}`,
  });

  revalidatePath("/super-admin/departments");
  revalidatePath("/super-admin/dashboard");
  const updated = await prisma.department.findUnique({
    where: { id },
    include: { head: { select: { id: true, name: true, email: true } }, _count: { select: { staff: true } } },
  });
  return updated;
}

export async function deleteDepartment(id: string) {
  const session = await requireSuperAdmin();

  const staffCount = await prisma.user.count({ where: { departmentId: id } });
  if (staffCount > 0) {
    throw new Error("Cannot delete department with assigned staff. Reassign staff first.");
  }

  // Detach department head (if any) before deleting so user records don't keep stale refs
  const dept = await prisma.department.findUnique({ where: { id } });
  if (dept?.headId) {
    const head = await prisma.user.findUnique({ where: { id: dept.headId } });
    if (head) {
      await prisma.user.update({
        where: { id: head.id },
        data: { role: head.role === 'MANAGER' ? 'EMPLOYEE' : head.role, departmentId: null, departmentName: null },
      });
      await prisma.employeeRecord.updateMany({
        where: { employeeId: head.employeeId },
        data: { role: head.role === 'MANAGER' ? 'EMPLOYEE' : head.role, departmentName: null },
      });
    }
  }

  await prisma.department.delete({ where: { id } });

  await createAuditLog({
    actorId: session.user.id,
    action: "DELETE",
    entityType: "Department",
    entityId: id,
    details: "Deleted department",
  });

  revalidatePath("/super-admin/departments");
  revalidatePath("/super-admin/dashboard");
  return { success: true };
}
