"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireHrAdmin } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";

export async function addToBlacklist(userId: string, reason?: string, attachmentPath?: string) {
  const session = await requireHrAdmin();

  if (!userId) throw new Error("userId is required");

  // Defensive: prisma client might not have blacklist model generated
  const p: any = prisma as any;
  if (!p.blacklist || typeof p.blacklist.upsert !== "function") {
    throw new Error("Blacklist model not available in Prisma client. Run `npx prisma generate`.");
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error("User not found");

  if (user.status !== "RESIGNED" && user.status !== "INACTIVE") {
    throw new Error("Only users with status RESIGNED or INACTIVE can be manually blacklisted.");
  }

  const entry = await prisma.$transaction(async (tx) => {
    const txAny = tx as any;

    const existingBlacklist = await txAny.blacklist.findUnique({ where: { userId } });

    const blacklistEntry = existingBlacklist
      ? await txAny.blacklist.update({
        where: { id: existingBlacklist.id },
        data: {
          reason: reason ?? `Blacklisted by HR (${session.user.id})`,
          ...(attachmentPath ? { attachmentPath } : {}),
        },
      })
      : await txAny.blacklist.create({
        data: {
          user: { connect: { id: userId } },
          reason: reason ?? `Blacklisted by HR (${session.user.id})`,
          ...(attachmentPath ? { attachmentPath } : {}),
        },
      });

    await tx.user.update({ where: { id: userId }, data: { isActive: false, status: "TERMINATED" } });
    await tx.employeeRecord.updateMany({ where: { employeeId: user.employeeId }, data: { isActive: false, status: "TERMINATED" } });

    return blacklistEntry;
  });

  await createAuditLog({
    actorId: session.user.id,
    action: "CREATE",
    entityType: "BLACKLIST",
    entityId: entry.id,
    details: `Added user ${user.employeeId} (${user.name}) to blacklist. Reason: ${entry.reason}`,
  });

  revalidatePath("/hr-admin/blacklist");
  revalidatePath("/hr-admin/employees");

  return { success: true, entry };
}

export async function removeFromBlacklist(userId: string) {
  const session = await requireHrAdmin();
  if (!userId) throw new Error("userId is required");

  const p: any = prisma as any;
  if (!p.blacklist || typeof p.blacklist.deleteMany !== "function") {
    throw new Error("Blacklist model not available in Prisma client. Run `npx prisma generate`.");
  }

  const existing = await p.blacklist.findUnique({ where: { userId } });
  if (!existing) throw new Error("Blacklist entry not found for user");

  await p.blacklist.delete({ where: { id: existing.id } });

  await createAuditLog({
    actorId: session.user.id,
    action: "DELETE",
    entityType: "BLACKLIST",
    entityId: existing.id,
    details: `Removed user ${userId} from blacklist`,
  });

  revalidatePath("/hr-admin/blacklist");
  return { success: true };
}
