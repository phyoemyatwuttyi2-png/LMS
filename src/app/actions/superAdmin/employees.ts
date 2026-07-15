"use server";

import { randomBytes } from "crypto";
import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";

function generateTemporaryPassword() {
  return `Skylark-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function createEmployeeAccount(formData: FormData) {
  const session = await requireSuperAdmin();

  const employeeId = (formData.get("employeeId") as string)?.trim().toUpperCase();
  const name = (formData.get("name") as string)?.trim();
  const email = (formData.get("email") as string)?.trim().toLowerCase();
  const departmentId = (formData.get("departmentId") as string)?.trim();
  const position = (formData.get("position") as string)?.trim();
  const employmentType = (formData.get("employmentType") as string)?.trim();
  const role = ((formData.get("role") as string)?.trim().toUpperCase() || "EMPLOYEE") as
    | "EMPLOYEE"
    | "MANAGER"
    | "HR_ADMIN";
  const password = (formData.get("password") as string)?.trim() || generateTemporaryPassword();

  if (!employeeId || !name || !email || !position || !employmentType) {
    throw new Error("Employee ID, name, email, position, and employment type are required.");
  }

  if (password.length < 8) {
    throw new Error("Temporary password must be at least 8 characters long.");
  }

  const department = departmentId ? await prisma.department.findUnique({ where: { id: departmentId } }) : null;

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [{ employeeId }, { email }, { username: employeeId }],
    },
  });

  if (existingUser) {
    throw new Error("An employee account with that ID or email already exists.");
  }

  const passwordHash = await hash(password, 12);

  const [employeeRecord, user] = await prisma.$transaction(async (tx) => {
    const createdRecord = await tx.employeeRecord.upsert({
      where: { employeeId },
      update: {
        name,
        email,
        position,
        departmentName: department?.name ?? null,
        employmentType,
        role,
        isActive: true,
      },
      create: {
        employeeId,
        name,
        email,
        position,
        departmentName: department?.name ?? null,
        employmentType,
        role,
        isActive: true,
      },
    });

    const createdUser = await tx.user.create({
      data: ({
        employeeId,
        username: employeeId,
        email,
        name,
        position,
        departmentId: department?.id ?? null,
        departmentName: department?.name ?? null,
        employmentType,
        role,
        passwordHash,
        isActive: true,
        status: "ACTIVE",
        mustChangePassword: true,
      } as any),
    });

    return [createdRecord, createdUser] as const;
  });

  await createAuditLog({
    actorId: session.user.id,
    action: "CREATE",
    entityType: "EMPLOYEE_ACCOUNT",
    entityId: user.id,
    details: `Created employee account ${employeeId} for ${name} (${role})`,
  });

  revalidatePath("/super-admin/employees");
  revalidatePath("/super-admin/dashboard");

  return { success: true, employeeId, temporaryPassword: password };
}
