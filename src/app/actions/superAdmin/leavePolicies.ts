"use server";

import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";
import type { ApprovalWorkflow, LeaveTypeCode } from "@/lib/enums";
import {
  getApplicableLeaveTypes,
  calculateAnnualLeaveEntitlement,
  normalizePolicyTargetRole,
  parsePolicyTargetRoles,
  syncLeaveBalancesForUser,
} from "@/lib/leaveEntitlements";
import { revalidatePath } from "next/cache";

const LEAVE_TYPE_DEFAULTS: { code: LeaveTypeCode; displayName: string; maxDays: number }[] = [
  { code: "CASUAL", displayName: "Casual Leave", maxDays: 10 },
  { code: "MEDICAL", displayName: "Medical Leave", maxDays: 14 },
  { code: "ANNUAL", displayName: "Annual Leave", maxDays: 14 },
  { code: "MATERNITY", displayName: "Maternity Leave", maxDays: 90 },
  { code: "EXAMINATION", displayName: "Examination Leave", maxDays: 5 },
  { code: "SOCIAL_BEREAVEMENT", displayName: "Social & Bereavement Leave", maxDays: 3 },
  { code: "UNPAID_MEDICAL", displayName: "Extended Medical Leave (Unpaid)", maxDays: 30 },
];

export async function getLeavePolicies() {
  await requireSuperAdmin();

  return prisma.leavePolicy.findMany({
    include: { leaveTypes: true },
    orderBy: { createdAt: "desc" },
  });
}

export async function createLeavePolicy(formData: FormData) {
  const session = await requireSuperAdmin();

  const name = (formData.get("name") as string)?.trim();
  const description = (formData.get("description") as string)?.trim() || null;
  const annualLeaveLimit = parseFloat(formData.get("annualLeaveLimit") as string) || 14;
  const carryForwardEnabled = formData.get("carryForwardEnabled") === "on";
  const maxCarryForwardDays = parseFloat(formData.get("maxCarryForwardDays") as string) || 5;
  const targetRoles = normalizePolicyTargetRole((formData.get("targetRoles") as string)?.trim() || "EMPLOYEE");

  if (!name) throw new Error("Policy name is required");

  const casualDays = parseFloat(formData.get("casualDays") as string) || 10;
  const medicalDays = parseFloat(formData.get("medicalDays") as string) || 14;
  const annualDays = parseFloat(formData.get("annualDays") as string) || 14;
  const maternityDays = parseFloat(formData.get("maternityDays") as string) || 90;
  const examinationDays = parseFloat(formData.get("examinationDays") as string) || 5;
  const socialBereavementDays = parseFloat(formData.get("socialBereavementDays") as string) || 3;
  const extendedMedicalDays = parseFloat(formData.get("extendedMedicalDays") as string) || 30;

  // service period specific annual allocations
  const annualY1to3 = parseFloat(formData.get("annualY1to3") as string) || 0;
  const annualY4 = parseFloat(formData.get("annualY4") as string) || 0;
  const annualY5 = parseFloat(formData.get("annualY5") as string) || 0;
  const annualY6 = parseFloat(formData.get("annualY6") as string) || 0;
  const annualY7plus = parseFloat(formData.get("annualY7plus") as string) || 0;

  const typeLimits: Partial<Record<LeaveTypeCode, number>> = {
    CASUAL: casualDays,
    MEDICAL: medicalDays,
    ANNUAL: annualDays,
    MATERNITY: maternityDays,
    EXAMINATION: examinationDays,
    SOCIAL_BEREAVEMENT: socialBereavementDays,
    UNPAID_MEDICAL: extendedMedicalDays,
  };

  let policy;
  try {
    policy = await prisma.leavePolicy.create({
      data: {
        name,
        description,
        annualLeaveLimit,
        // write explicit annual fields (schema updated)
        annualY1_3: annualY1to3 || undefined,
        annualY4: annualY4 || undefined,
        annualY5: annualY5 || undefined,
        annualY6: annualY6 || undefined,
        annualY7plus: annualY7plus || undefined,
        carryForwardEnabled,
        maxCarryForwardDays,
        targetRoles,
        leaveTypes: {
          create: LEAVE_TYPE_DEFAULTS.map((t) => ({
            code: t.code,
            displayName: t.displayName,
            maxDaysPerYear: typeLimits[t.code] ?? 0,
            requiresDocument: t.code === "MEDICAL" || t.code === "MATERNITY",
          })),
        },
      },
      include: { leaveTypes: true },
    });
  } catch (err: any) {
    const msg = String(err?.message ?? err);
    if (msg.includes("annualByService") || msg.includes("Unknown arg")) {
      // Retry without annualY* fields for compatibility
      policy = await prisma.leavePolicy.create({
        data: {
          name,
          description,
          annualLeaveLimit,
          carryForwardEnabled,
          maxCarryForwardDays,
          targetRoles,
          leaveTypes: {
            create: LEAVE_TYPE_DEFAULTS.map((t) => ({
              code: t.code,
              displayName: t.displayName,
              maxDaysPerYear: typeLimits[t.code] ?? 0,
              requiresDocument: t.code === "MEDICAL" || t.code === "MATERNITY",
            })),
          },
        },
        include: { leaveTypes: true },
      });
    } else {
      throw err;
    }
  }

  // Auto-apply policy to targeted users and count updated users
  let createdUpdatedCount = 0;
  try {
    const target = policy.targetRoles ?? "ALL";
    const parsedTargetRoles = parsePolicyTargetRoles(target);
    const roles = parsedTargetRoles.includes("ALL") ? null : parsedTargetRoles;

    const users = await prisma.user.findMany({
      where: roles ? { role: { in: roles }, isActive: true } : { isActive: true },
    });

    if (users.length > 0) {
      for (const user of users) {
        try {
          await prisma.$transaction(async (tx) => {
            await syncLeaveBalancesForUser(tx, user.id, { joinDate: user.joinDate, employmentType: user.employmentType });
          });
          createdUpdatedCount += 1;
        } catch (err) {
          console.error(`Failed to apply policy to user ${user.id}:`, err);
        }
      }
    }
  } catch (err) {
    // log but don't prevent policy creation
    console.error("Failed to auto-apply leave policy:", err);
  }

  await createAuditLog({
    actorId: session.user.id,
    action: "CREATE",
    entityType: "LeavePolicy",
    entityId: policy.id,
    details: `Created leave policy: ${name}`,
  });

  revalidatePath("/super-admin/leave-policies");
  return { success: true, updatedCount: createdUpdatedCount };
}

export async function updateLeavePolicy(formData: FormData) {
  const session = await requireSuperAdmin();
  let updatedCount = 0;

  const id = formData.get("id") as string;
  const name = (formData.get("name") as string)?.trim();
  const description = (formData.get("description") as string)?.trim() || null;
  const annualLeaveLimit = parseFloat(formData.get("annualLeaveLimit") as string) || 14;
  // approvalWorkflow removed from form processing
  const carryForwardEnabled = formData.get("carryForwardEnabled") === "on";
  const maxCarryForwardDays = parseFloat(formData.get("maxCarryForwardDays") as string) || 5;
  const targetRoles = normalizePolicyTargetRole((formData.get("targetRoles") as string)?.trim() || "EMPLOYEE");
  const isActive = formData.get("isActive") !== "false";

  if (!id || !name) throw new Error("Invalid policy data");

  try {
    await prisma.leavePolicy.update({
      where: { id },
      data: {
        name,
        description,
        annualLeaveLimit,
        // update explicit annual fields
        annualY1_3: parseFloat(formData.get("annualY1to3") as string) || undefined,
        annualY4: parseFloat(formData.get("annualY4") as string) || undefined,
        annualY5: parseFloat(formData.get("annualY5") as string) || undefined,
        annualY6: parseFloat(formData.get("annualY6") as string) || undefined,
        annualY7plus: parseFloat(formData.get("annualY7plus") as string) || undefined,
        carryForwardEnabled,
        maxCarryForwardDays,
        targetRoles,
        isActive,
      },
    });
  } catch (err: any) {
    const msg = String(err?.message ?? err);
    if (msg.includes("annualByService") || msg.includes("Unknown arg")) {
      // Retry update without annualY* fields for compatibility
      await prisma.leavePolicy.update({
        where: { id },
        data: {
          name,
          description,
          annualLeaveLimit,
          carryForwardEnabled,
          maxCarryForwardDays,
          targetRoles,
          isActive,
        },
      });
    } else {
      throw err;
    }
  }

  const typeUpdates: Record<string, number> = {
    CASUAL: parseFloat(formData.get("casualDays") as string) || 10,
    MEDICAL: parseFloat(formData.get("medicalDays") as string) || 14,
    ANNUAL: parseFloat(formData.get("annualDays") as string) || 14,
    MATERNITY: parseFloat(formData.get("maternityDays") as string) || 90,
    EXAMINATION: parseFloat(formData.get("examinationDays") as string) || 5,
    SOCIAL_BEREAVEMENT: parseFloat(formData.get("socialBereavementDays") as string) || 3,
    UNPAID_MEDICAL: parseFloat(formData.get("extendedMedicalDays") as string) || 30,
  };

  for (const [code, maxDays] of Object.entries(typeUpdates)) {
    await prisma.leaveTypeConfig.updateMany({
      where: { policyId: id, code: code as LeaveTypeCode },
      data: { maxDaysPerYear: maxDays },
    });
  }

  // Auto-apply updated policy to targeted users (same logic as create)
  try {
    const updatedPolicy = await prisma.leavePolicy.findUnique({ where: { id }, include: { leaveTypes: true } });
    if (updatedPolicy) {
      const target = updatedPolicy.targetRoles ?? "ALL";
      const parsedTargetRoles = parsePolicyTargetRoles(target);
      const roles = parsedTargetRoles.includes("ALL") ? null : parsedTargetRoles;

      const users = await prisma.user.findMany({
        where: roles ? { role: { in: roles }, isActive: true } : { isActive: true },
      });

      if (users.length > 0) {
        let localUpdatedCount = 0;
        for (const user of users) {
          try {
            await prisma.$transaction(async (tx) => {
              await syncLeaveBalancesForUser(tx, user.id, { joinDate: user.joinDate, employmentType: user.employmentType });
            });
            localUpdatedCount += 1;
          } catch (err) {
            console.error(`Failed to apply updated policy to user ${user.id}:`, err);
          }
        }
        updatedCount = localUpdatedCount;
      }
    }
  } catch (err) {
    console.error("Failed to auto-apply updated leave policy:", err);
  }

  await createAuditLog({
    actorId: session.user.id,
    action: "UPDATE",
    entityType: "LeavePolicy",
    entityId: id,
    details: `Updated leave policy: ${name}`,
  });

  revalidatePath("/super-admin/leave-policies");
  return { success: true };
}

export async function deleteLeavePolicy(id: string) {
  const session = await requireSuperAdmin();

  await prisma.leavePolicy.delete({ where: { id } });

  await createAuditLog({
    actorId: session.user.id,
    action: "DELETE",
    entityType: "LeavePolicy",
    entityId: id,
    details: "Deleted leave policy",
  });

  revalidatePath("/super-admin/leave-policies");
  return { success: true };
}
