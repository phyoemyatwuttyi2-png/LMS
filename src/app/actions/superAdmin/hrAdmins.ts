"use server";

import { randomBytes } from "crypto";
import { hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";
import { revalidatePath } from "next/cache";
import { syncLeaveBalancesForUser } from "@/lib/leaveEntitlements";

function generateTemporaryPassword() {
  return `Skylark-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function getHrAdmins() {
  await requireSuperAdmin();

  return prisma.user.findMany({
    where: { role: { in: ["HR_ADMIN", "HR_HOD"] } },
    select: {
      role: true,
      id: true,
      username: true,
      employeeId: true,
      email: true,
      name: true,
      phone: true,
      address: true,
      position: true,
      employmentType: true,
      basicSalary: true,
      joinDate: true,
      isActive: true,
      createdAt: true,
      hrPermissions: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getHrAdminActivityLogs(hrAdminId: string) {
  await requireSuperAdmin();

  return prisma.auditLog.findMany({
    where: {
      entityId: hrAdminId,
      OR: [{ entityType: "HR_ADMIN" }, { entityType: "HR_HOD" }],
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function createHrAdmin(formData: FormData) {
  const session = await requireSuperAdmin();
  const employeeId = (formData.get("employeeId") as string)?.trim().toUpperCase();
  const name = (formData.get("name") as string)?.trim();
  const email = (formData.get("email") as string)?.trim();
  const role = ((formData.get("role") as string) || "HR_ADMIN").trim();
  const rawPassword = (formData.get("password") as string | null)?.trim() || "";
  const password = rawPassword || generateTemporaryPassword();
  const phone = (formData.get("phone") as string)?.trim() || null;
  const address = (formData.get("address") as string)?.trim() || null;
  const position = (formData.get("position") as string)?.trim();
  const employmentType = (formData.get("employmentType") as string)?.trim();
  const basicSalaryStr = (formData.get("basicSalary") as string)?.trim() || "";
  const joinDateStr = (formData.get("joinDate") as string)?.trim();

  if (!employeeId || !name || !email || !position || !employmentType || !basicSalaryStr || !joinDateStr) {
    throw new Error("All fields required. Ensure employee ID, name, email, position, employment type, basic salary and join date are provided.");
  }

  if (rawPassword && password.length < 8) {
    throw new Error("Password must be at least 8 characters.");
  }

  const basicSalary = parseFloat(basicSalaryStr.replace(/,/g, ""));
  if (Number.isNaN(basicSalary) || basicSalary < 0) throw new Error("Basic salary must be a valid non-negative number.");
  const joinDate = new Date(joinDateStr);
  if (isNaN(joinDate.getTime())) throw new Error("Invalid join date provided.");

  const passwordHash = await hash(password, 12);
  const mustChangePassword = rawPassword === "";

  if (phone) {
    const existingPhoneUser = await prisma.user.findFirst({ where: { phone } });
    if (existingPhoneUser) {
      throw new Error("An account with that phone number already exists.");
    }

    const existingPhoneRecord = await prisma.employeeRecord.findFirst({ where: { phone } });
    if (existingPhoneRecord) {
      throw new Error("An account with that phone number already exists.");
    }
  }

  // Ensure HR department exists (auto-include HR admins)
  const hrDept = await prisma.department.upsert({
    where: { code: "HR" },
    update: { name: "Human Resources", description: "Human Resources" },
    create: { name: "Human Resources", code: "HR", description: "Human Resources" },
  });

  // Ensure there is an employee record so credentials auth can validate
  await prisma.employeeRecord.upsert({
    where: { employeeId },
    update: {
      name,
      email,
      phone,
      address,
      position,
      departmentName: hrDept.name,
      employmentType,
      basicSalary,
      role: role,
      isActive: true,
      joinDate,
    },
    create: {
      employeeId,
      name,
      email,
      phone,
      address,
      position,
      departmentName: hrDept.name,
      employmentType,
      basicSalary,
      role: role,
      isActive: true,
      joinDate,
    },
  });

  const user = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: ({
        employeeId,
        username: employeeId,
        email,
        phone,
        address,
        name,
        position,
        departmentId: hrDept.id,
        departmentName: hrDept.name,
        employmentType,
        basicSalary,
        role: role,
        passwordHash,
        isActive: true,
        status: "ACTIVE",
        joinDate,
        mustChangePassword,
        hrPermissions: {
          create: {
            canApproveLeave: formData.get("canApproveLeave") === "on",
            canManageEmployees: formData.get("canManageEmployees") === "on",
            canViewReports: formData.get("canViewReports") === "on",
            canManagePolicies: formData.get("canManagePolicies") === "on",
            canManageDepartments: formData.get("canManageDepartments") === "on",
          },
        },
      } as any),
    });

    await syncLeaveBalancesForUser(tx, createdUser.id, {
      joinDate,
      employmentType,
    });

    return createdUser;
  });

    await createAuditLog({
    actorId: session.user.id,
    action: "CREATE",
      entityType: role === "HR_HOD" ? "HR_HOD" : "HR_ADMIN",
    entityId: user.id,
    details: `Created HR Admin: ${email}`,
  });

  // Ensure HR department staff count is accurate: backfill users with matching departmentName
  await prisma.user.updateMany({ where: { departmentId: null, departmentName: hrDept.name }, data: { departmentId: hrDept.id } });
  await prisma.employeeRecord.updateMany({ where: { departmentName: hrDept.name }, data: { departmentName: hrDept.name } });

  revalidatePath("/super-admin/hr-admins");
  revalidatePath("/super-admin/dashboard");
  return { success: true, temporaryPassword: mustChangePassword ? password : null };
}

export async function updateHrAdmin(formData: FormData) {
  const session = await requireSuperAdmin();

  const id = formData.get("id") as string;
  const newEmployeeId = (formData.get("employeeId") as string)?.trim().toUpperCase() || null;
  const name = (formData.get("name") as string)?.trim();
  const email = (formData.get("email") as string)?.trim();
  const phone = (formData.get("phone") as string)?.trim() || null;
  const address = (formData.get("address") as string)?.trim() || null;
  const position = (formData.get("position") as string)?.trim() || null;
  const employmentType = (formData.get("employmentType") as string)?.trim() || null;
  const basicSalaryStr = (formData.get("basicSalary") as string)?.trim() || "";
  const joinDateStr = (formData.get("joinDate") as string)?.trim();
  const isActive = formData.get("isActive") === "true";

  const newRole = ((formData.get("role") as string) || null)?.trim() || null;

  if (!id || !newEmployeeId || !name || !email || !position || !employmentType || !basicSalaryStr || !joinDateStr) {
    throw new Error("Invalid HR Admin data");
  }

  const basicSalary = parseFloat(basicSalaryStr.replace(/,/g, ""));
  if (Number.isNaN(basicSalary) || basicSalary < 0) throw new Error("Basic salary must be a valid non-negative number.");

  const joinDate = new Date(joinDateStr);
  if (isNaN(joinDate.getTime())) throw new Error("Invalid join date provided.");

  const user = await prisma.user.findUnique({ where: { id }, select: { employeeId: true } });
  if (!user) throw new Error("HR Admin not found.");
  // If employeeId is changing, ensure uniqueness and cascade to employee records
  if (newEmployeeId !== user.employeeId) {
    const existing = await prisma.user.findFirst({ where: { employeeId: newEmployeeId } });
    if (existing && existing.id !== id) {
      throw new Error("An account with that User ID already exists.");
    }

    await prisma.user.update({
      where: { id },
      data: {
        employeeId: newEmployeeId,
        username: newEmployeeId,
        name,
        email,
        phone,
        address,
        position,
        employmentType,
        basicSalary,
        joinDate,
        isActive,
        ...(newRole ? { role: newRole } : {}),
      },
    });

    await prisma.employeeRecord.updateMany({
      where: { employeeId: user.employeeId },
      data: {
        employeeId: newEmployeeId,
        name,
        email,
        phone,
        address,
        position,
        employmentType,
        basicSalary,
        joinDate,
      },
    });
  } else {
    await prisma.user.update({
      where: { id },
      data: {
        name,
        email,
        phone,
        address,
        position,
        employmentType,
        basicSalary,
        joinDate,
        isActive,
        ...(newRole ? { role: newRole } : {}),
      },
    });

    await prisma.employeeRecord.updateMany({
      where: { employeeId: user.employeeId },
      data: {
        name,
        email,
        phone,
        address,
        position,
        employmentType,
        basicSalary,
        joinDate,
      },
    });
  }

  await prisma.hrAdminPermission.upsert({
    where: { userId: id },
    create: {
      userId: id,
      canApproveLeave: formData.get("canApproveLeave") === "on",
      canManageEmployees: formData.get("canManageEmployees") === "on",
      canViewReports: formData.get("canViewReports") === "on",
      canManagePolicies: formData.get("canManagePolicies") === "on",
      canManageDepartments: formData.get("canManageDepartments") === "on",
    },
    update: {
      canApproveLeave: formData.get("canApproveLeave") === "on",
      canManageEmployees: formData.get("canManageEmployees") === "on",
      canViewReports: formData.get("canViewReports") === "on",
      canManagePolicies: formData.get("canManagePolicies") === "on",
      canManageDepartments: formData.get("canManageDepartments") === "on",
    },
  });

  await syncLeaveBalancesForUser(prisma, id, {
    joinDate,
    employmentType,
  });

  await createAuditLog({
    actorId: session.user.id,
    action: "UPDATE",
    entityType: newRole === "HR_HOD" ? "HR_HOD" : "HR_ADMIN",
    entityId: id,
    details: `Updated HR Admin: ${email}`,
  });

  revalidatePath("/super-admin/hr-admins");
  return { success: true };
}

export async function resetHrAdminPassword(formData: FormData) {
  const session = await requireSuperAdmin();

  const id = formData.get("id") as string;
  const password = formData.get("password") as string;

  if (!id || !password || password.length < 8) {
    throw new Error("Password must be at least 8 characters");
  }

  const passwordHash = await hash(password, 12);
  await prisma.user.update({ where: { id }, data: { passwordHash } });

  const target = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  await createAuditLog({
    actorId: session.user.id,
    action: "RESET_PASSWORD",
    entityType: target?.role === "HR_HOD" ? "HR_HOD" : "HR_ADMIN",
    entityId: id,
    details: "Password reset by Super Admin",
  });

  revalidatePath("/super-admin/hr-admins");
  return { success: true };
}

export async function deleteHrAdmin(id: string) {
  const session = await requireSuperAdmin();
  const target = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  const deletedRole = target?.role === "HR_HOD" ? "HR_HOD" : "HR_ADMIN";

  await prisma.user.delete({ where: { id } });

  await createAuditLog({
    actorId: session.user.id,
    action: "DELETE",
    entityType: deletedRole,
    entityId: id,
    details: "Deleted HR Admin account",
  });

  revalidatePath("/super-admin/hr-admins");
  revalidatePath("/super-admin/dashboard");
  return { success: true };
}

export async function toggleHrAdminStatus(id: string, isActive: boolean) {
  const session = await requireSuperAdmin();

  await prisma.user.update({ where: { id }, data: { isActive } });

  const target2 = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  await createAuditLog({
    actorId: session.user.id,
    action: isActive ? "ACTIVATE" : "DEACTIVATE",
    entityType: target2?.role === "HR_HOD" ? "HR_HOD" : "HR_ADMIN",
    entityId: id,
    details: `HR Admin ${isActive ? "activated" : "deactivated"}`,
  });

  revalidatePath("/super-admin/hr-admins");
  return { success: true };
}
