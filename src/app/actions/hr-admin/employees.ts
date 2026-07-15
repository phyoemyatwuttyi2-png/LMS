"use server";

import { randomBytes } from "crypto";
import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireHrAdmin } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";
import { syncLeaveBalancesForUser } from "@/lib/leaveEntitlements";

function generateTemporaryPassword() {
  return `Skylark-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function createEmployee(formData: FormData) {
  const session = await requireHrAdmin();

  const employeeId = (formData.get("employeeId") as string)?.trim().toUpperCase();
  const name = (formData.get("name") as string)?.trim();
  const email = (formData.get("email") as string)?.trim().toLowerCase();
  const phone = (formData.get("phone") as string)?.trim() || null;
  const address = (formData.get("address") as string)?.trim() || null;
  const departmentId = (formData.get("departmentId") as string)?.trim() || null;
  const position = (formData.get("position") as string)?.trim();
  const employmentType = (formData.get("employmentType") as string)?.trim();
  const role = (formData.get("role") as string)?.trim().toUpperCase() || "EMPLOYEE";
  const joinDateStr = (formData.get("joinDate") as string)?.trim();
  const basicSalaryStr = (formData.get("basicSalary") as string)?.trim();
  const password = (formData.get("password") as string)?.trim() || generateTemporaryPassword();

  if (!employeeId || !name || !email || !position || !employmentType || !joinDateStr || !basicSalaryStr) {
    throw new Error("User ID, name, email, position, employment type, join date, and basic salary are required.");
  }

  const basicSalary = parseFloat(basicSalaryStr.replace(/,/g, ""));
  if (Number.isNaN(basicSalary) || basicSalary < 0) {
    throw new Error("Basic salary must be a valid non-negative number.");
  }

  const joinDate = new Date(joinDateStr);
  if (isNaN(joinDate.getTime())) {
    throw new Error("Invalid join date provided.");
  }

  const department = departmentId ? await prisma.department.findUnique({ where: { id: departmentId } }) : null;

  // If there are departments configured, require selecting one to avoid creating unassigned staff by mistake
  const deptCount = await prisma.department.count();
  if (!departmentId && deptCount > 0) {
    throw new Error("Please select a Department for the new employee. Unassigned employees are not allowed when departments exist.");
  }

  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [{ employeeId }, { email }, { username: employeeId }],
    },
  });

  if (existingUser) {
    throw new Error("An employee with that User ID or email already exists.");
  }

  if (phone) {
    const existingPhoneUser = await prisma.user.findFirst({ where: { phone } });
    if (existingPhoneUser) {
      throw new Error("An employee with that phone number already exists.");
    }

    const existingPhoneRecord = await prisma.employeeRecord.findFirst({ where: { phone } });
    if (existingPhoneRecord) {
      throw new Error("An employee with that phone number already exists.");
    }
  }

  const passwordHash = await hash(password, 12);

  // Only allow HR admins to create MANAGER or EMPLOYEE accounts
  const allowedRoles = ["EMPLOYEE", "MANAGER"];
  if (!allowedRoles.includes(role)) {
    throw new Error("HR admins can only create Manager or Employee accounts.");
  }

  const [employeeRecord, user] = await prisma.$transaction(async (tx) => {
    // 1. Create/update employee record
    const createdRecord = await tx.employeeRecord.upsert({
      where: { employeeId },
      update: {
        name,
        email,
        phone,
        address,
        position,
        departmentName: department?.name ?? null,
        employmentType,
        basicSalary,
        role,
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
        departmentName: department?.name ?? null,
        employmentType,
        basicSalary,
        role,
        isActive: true,
        joinDate,
      },
    });

    // 2. Create actual User account
    const createdUser = await tx.user.create({
      data: {
        employeeId,
        username: employeeId, // username matches employeeId (User ID)
        email,
        phone,
        address,
        name,
        position,
        department: department ? { connect: { id: department.id } } : undefined,
        departmentName: department?.name ?? null,
        employmentType,
        basicSalary,
        role,
        passwordHash,
        isActive: true,
        status: "ACTIVE",
        mustChangePassword: true,
        joinDate,
      },
    });

    // 3. Create HrAdminPermission if role is HR_ADMIN
    if (role === "HR_ADMIN") {
      await tx.hrAdminPermission.create({
        data: {
          userId: createdUser.id,
          canApproveLeave: true,
          canManageEmployees: true,
          canViewReports: true,
          canManagePolicies: false,
          canManageDepartments: false,
        },
      });
    }

    // 4. Populate policy-based leave balances from join date and employment type
    await syncLeaveBalancesForUser(tx, createdUser.id, {
      joinDate,
      employmentType,
    });

    return [createdRecord, createdUser] as const;
  });

  await createAuditLog({
    actorId: session.user.id,
    action: "CREATE",
    entityType: "USER",
    entityId: user.id,
    details: `HR Admin created employee account ${employeeId} for ${name} (${role})`,
  });

  revalidatePath("/hr-admin/employees");
  revalidatePath("/hr-admin/dashboard");

  return {
    success: true,
    employeeId,
    temporaryPassword: password,
    employee: user,
  };
}

export async function updateEmployee(id: string, formData: FormData) {
  const session = await requireHrAdmin();

  const employeeId = (formData.get("employeeId") as string)?.trim().toUpperCase();
  const name = (formData.get("name") as string)?.trim();
  const email = (formData.get("email") as string)?.trim().toLowerCase();
  const phone = (formData.get("phone") as string)?.trim() || null;
  const address = (formData.get("address") as string)?.trim() || null;
  const departmentId = (formData.get("departmentId") as string)?.trim() || null;
  const position = (formData.get("position") as string)?.trim();
  const employmentType = (formData.get("employmentType") as string)?.trim();
  const role = (formData.get("role") as string)?.trim().toUpperCase() || "EMPLOYEE";
  const joinDateStr = (formData.get("joinDate") as string)?.trim();
  const statusStr = (formData.get("status") as string) ?? null;
  const isActiveStr = formData.get("isActive") as string;
  const basicSalaryStr = (formData.get("basicSalary") as string)?.trim();
  const password = (formData.get("password") as string)?.trim();

  if (!employeeId || !name || !email || !position || !employmentType || !joinDateStr || !basicSalaryStr) {
    throw new Error("User ID, name, email, position, employment type, join date, and basic salary are required.");
  }

  const joinDate = new Date(joinDateStr);
  if (isNaN(joinDate.getTime())) {
    throw new Error("Invalid join date provided.");
  }

  // Determine isActive from explicit status when provided, otherwise fallback to legacy isActive field
  const isActive = statusStr ? statusStr === "ACTIVE" : isActiveStr === "true";
  const basicSalary = parseFloat(basicSalaryStr.replace(/,/g, ""));
  if (Number.isNaN(basicSalary) || basicSalary < 0) {
    throw new Error("Basic salary must be a valid non-negative number.");
  }

  const department = departmentId ? await prisma.department.findUnique({ where: { id: departmentId } }) : null;

  const existingUser = await prisma.user.findUnique({ where: { id } });
  if (!existingUser) {
    throw new Error("Employee not found.");
  }

  // Prevent HR admins from modifying HR admin accounts or their own account
  if (existingUser.role === "HR_ADMIN") {
    throw new Error("HR admins cannot modify HR admin accounts.");
  }
  if (existingUser.id === session.user.id) {
    throw new Error("HR admins cannot modify their own account.");
  }

  // Keep employeeId and name fixed in edit mode
  const fixedEmployeeId = existingUser.employeeId;
  const fixedName = existingUser.name;

  // Check unique constraints for other users by email only
  const duplicateUser = await prisma.user.findFirst({
    where: {
      id: { not: id },
      email,
    },
  });

  if (duplicateUser) {
    throw new Error("Another employee with that User ID or email already exists.");
  }

  if (phone) {
    const duplicatePhoneUser = await prisma.user.findFirst({
      where: {
        id: { not: id },
        phone,
      },
    });
    if (duplicatePhoneUser) {
      throw new Error("Another employee with that phone number already exists.");
    }

    const duplicatePhoneRecord = await prisma.employeeRecord.findFirst({
      where: {
        phone,
        employeeId: { not: existingUser.employeeId },
      },
    });
    if (duplicatePhoneRecord) {
      throw new Error("Another employee with that phone number already exists.");
    }
  }

  const updateData: any = {
    employeeId: fixedEmployeeId,
    username: fixedEmployeeId,
    email,
    phone,
    address,
    name: fixedName,
    position,
    department: department ? { connect: { id: department.id } } : { disconnect: true },
    departmentName: department?.name ?? null,
    employmentType,
    basicSalary,
    role,
    isActive,
    status: statusStr ?? (isActive ? "ACTIVE" : "INACTIVE"),
    joinDate,
  };

  if (password) {
    if (password.length < 8) {
      throw new Error("Password must be at least 8 characters long.");
    }
    updateData.passwordHash = await hash(password, 12);
  }

  await prisma.$transaction(async (tx) => {
    // 1. Update Employee Record
    await tx.employeeRecord.upsert({
      where: { employeeId: existingUser.employeeId },
      update: {
        employeeId: fixedEmployeeId,
        name: fixedName,
        email,
        phone,
        address,
        position,
        departmentName: department?.name ?? null,
        employmentType,
        basicSalary,
        role,
        isActive,
        joinDate,
      },
      create: {
        employeeId: fixedEmployeeId,
        name: fixedName,
        email,
        phone,
        address,
        position,
        departmentName: department?.name ?? null,
        employmentType,
        basicSalary,
        role,
        isActive,
        joinDate,
      },
    });

    // 2. Update User details
    const updatedUser = await tx.user.update({
      where: { id },
      data: updateData,
    });

    // 2b. Maintain blacklist only for manual blacklist actions.
    // We no longer auto-blacklist users simply because they are marked INACTIVE.
    // The manual blacklist action remains responsible for creating the blacklist entry.

    // 3. Handle HR permissions dynamically if role changes
    const existingPerm = await tx.hrAdminPermission.findUnique({ where: { userId: id } });
    if (role === "HR_ADMIN" && !existingPerm) {
      await tx.hrAdminPermission.create({
        data: {
          userId: id,
          canApproveLeave: true,
          canManageEmployees: true,
          canViewReports: true,
          canManagePolicies: false,
          canManageDepartments: false,
        },
      });
    } else if (role !== "HR_ADMIN" && existingPerm) {
      await tx.hrAdminPermission.delete({ where: { userId: id } });
    }

    // 4. Re-sync leave balances when join date or employment type changes
    await syncLeaveBalancesForUser(tx, id, {
      joinDate,
      employmentType,
      childbirthCount: updatedUser.childbirthCount,
    });
  });

  await createAuditLog({
    actorId: session.user.id,
    action: "UPDATE",
    entityType: "USER",
    entityId: id,
    details: `HR Admin updated employee account ${employeeId} (${name})`,
  });

  revalidatePath("/hr-admin/employees");
  revalidatePath("/hr-admin/dashboard");

  return { success: true };
}

export async function deleteEmployee(id: string) {
  const session = await requireHrAdmin();

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) {
    throw new Error("Employee not found.");
  }

  if (user.role === "SUPER_ADMIN") {
    throw new Error("Super administrators cannot be deleted.");
  }

  // Prevent HR admins from deleting HR admin accounts or their own account
  if (user.role === "HR_ADMIN") {
    throw new Error("HR admins cannot delete HR admin accounts.");
  }
  if (user.id === session.user.id) {
    throw new Error("HR admins cannot delete their own account.");
  }

  await prisma.$transaction(async (tx) => {
    // 1. Nullify department head links so no department points to an inactive manager
    await tx.department.updateMany({ where: { headId: id }, data: { headId: null } });

    // 2. Remove HR admin permissions (inactive users should not retain elevated permissions)
    await tx.hrAdminPermission.deleteMany({ where: { userId: id } });

    // 3. Soft-deactivate the User record (preserve all related historical data)
    await tx.user.update({ where: { id }, data: { isActive: false, status: "TERMINATED" } });

    // 4. Soft-deactivate associated EmployeeRecord(s)
    await tx.employeeRecord.updateMany({ where: { employeeId: user.employeeId }, data: { isActive: false, status: "TERMINATED" } });

    // 5. Maintain blacklist entry for auditing (best-effort if model exists)
    const txAny = tx as any;
    if (txAny.blacklist && typeof txAny.blacklist.upsert === "function") {
      await txAny.blacklist.upsert({
        where: { userId: id },
        update: { reason: `Marked TERMINATED by HR (${session.user.id})` },
        create: { userId: id, reason: `Marked TERMINATED by HR (${session.user.id})` },
      });
    }
  });

  await createAuditLog({
    actorId: session.user.id,
    action: "DEACTIVATE",
    entityType: "USER",
    entityId: id,
    details: `HR Admin deactivated employee account ${user.employeeId} (${user.name})`,
  });

  revalidatePath("/hr-admin/employees");
  revalidatePath("/hr-admin/dashboard");

  return { success: true };
}

export async function reactivateEmployee(id: string) {
  const session = await requireHrAdmin();
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new Error("Employee not found.");

  if (user.role === "SUPER_ADMIN") {
    throw new Error("Super administrators cannot be reactivated via this endpoint.");
  }

  await prisma.$transaction(async (tx) => {
    // Restore user active flags
    await tx.user.update({ where: { id }, data: { isActive: true, status: "ACTIVE" } });
    // Restore employee record(s)
    await tx.employeeRecord.updateMany({ where: { employeeId: user.employeeId }, data: { isActive: true, status: "ACTIVE" } });

    // Remove blacklist entry if present (best-effort)
    const txAny = tx as any;
    if (txAny.blacklist && typeof txAny.blacklist.deleteMany === "function") {
      await txAny.blacklist.deleteMany({ where: { userId: id } });
    }
  });

  await createAuditLog({
    actorId: session.user.id,
    action: "REACTIVATE",
    entityType: "USER",
    entityId: id,
    details: `HR Admin reactivated employee account ${user.employeeId} (${user.name})`,
  });

  revalidatePath("/hr-admin/employees");
  revalidatePath("/hr-admin/dashboard");

  return { success: true };
}

