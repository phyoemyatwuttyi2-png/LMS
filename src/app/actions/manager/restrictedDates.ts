"use server";

import { prisma } from "@/lib/prisma";
import { requireManager } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";
import { formatDate, normalizeName, parseDateInput } from "@/lib/utils";
import { revalidatePath } from "next/cache";
import { broadcastEvent } from "@/lib/calendarBus";

async function resolveManagerTeamName(session: any) {
  const manager = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { headedDepartment: true },
  });
  const resolvedName = manager?.headedDepartment?.name || manager?.departmentName;
  if (!resolvedName) {
    throw new Error("Manager must be assigned to a department to restrict dates.");
  }
  return resolvedName.trim();
}

export async function createManagerRestrictedDate(name: string, dateStr: string, description?: string, teamName?: string, priority?: number) {
  const session = await requireManager();
  if (!name || !dateStr) throw new Error("Name and date are required.");
  const parsed = parseDateInput(dateStr);
  if (!parsed) throw new Error("Invalid date provided.");
  const date = parsed;
  const finalTeamName = await resolveManagerTeamName(session);

  const existing = await prisma.restrictedDate.findFirst({
    where: {
      date,
    },
  } as any);

  if (existing) {
    throw new Error(`A restricted date for ${formatDate(date)} already exists.`);
  }

  const restricted = await prisma.restrictedDate.create({
    data: {
      name,
      date,
      description: description || null,
      teamName: finalTeamName,
      managerId: session.user.id,
      priority: priority || 0,
    },
  });

  await createAuditLog({
    actorId: session.user.id,
    action: "CREATE",
    entityType: "RESTRICTED_DATE",
    entityId: restricted.id,
    details: `Manager created restricted date ${name} for team ${finalTeamName} on ${formatDate(date)}`,
  });

  const members = await prisma.user.findMany({ where: { departmentName: finalTeamName, isActive: true } });
  const notifications = members.map((m) => ({
    userId: m.id,
    title: "Important Team Restricted Day",
    message: `This date has been marked as an important team event. Please avoid requesting leave because attendance is required for team activities.`,
    link: m.role === "MANAGER" ? "/manager/notifications" : "/staff/notifications",
  }));
  if (notifications.length > 0) {
    await prisma.notification.createMany({ data: notifications });
    revalidatePath("/staff/notifications");
    revalidatePath("/manager/notifications");
  }

  revalidatePath("/manager/calendar");
  revalidatePath("/manager/dashboard");
  revalidatePath("/staff/calendar");
  revalidatePath("/staff/leave");

  try {
    broadcastEvent("restricted:created", { restricted });
  } catch (error) {
    // best-effort
  }

  return { success: true, restricted };
}

export async function updateManagerRestrictedDate(id: string, name: string, dateStr: string, description?: string, teamName?: string, priority?: number) {
  const session = await requireManager();
  if (!id || !name || !dateStr) throw new Error("ID, name, and date are required.");
  const parsed = parseDateInput(dateStr);
  if (!parsed) throw new Error("Invalid date provided.");
  const date = parsed;

  const existing = await prisma.restrictedDate.findUnique({ where: { id } });
  if (!existing) throw new Error("Restricted date not found.");
  if (existing.managerId !== session.user.id) throw new Error("Unauthorized to edit this restricted date.");

  const finalTeamName = await resolveManagerTeamName(session);

  const conflict = await prisma.restrictedDate.findFirst({
    where: {
      date,
      NOT: { id },
    } as any,
    include: { manager: { select: { role: true } } },
  });
  if (conflict) {
    const isHrRestricted = conflict.manager?.role !== "MANAGER";
    const conflictTeamName = normalizeName(conflict.teamName);
    const finalTeamNameNorm = normalizeName(finalTeamName);
    if (isHrRestricted || conflictTeamName === finalTeamNameNorm || !conflictTeamName || conflictTeamName === "all") {
      throw new Error(`A different restricted date is already configured for ${formatDate(date)}.`);
    }
  }

  const updated = await prisma.restrictedDate.update({
    where: { id },
    data: {
      name,
      date,
      description: description || null,
      teamName: finalTeamName,
      priority: priority || 0,
    },
  });

  await createAuditLog({
    actorId: session.user.id,
    action: "UPDATE",
    entityType: "RESTRICTED_DATE",
    entityId: id,
    details: `Manager updated restricted date ${name} for team ${finalTeamName} on ${formatDate(date)}`,
  });

  const members = await prisma.user.findMany({ where: { departmentName: finalTeamName, isActive: true } });
  const notifications = members.map((m) => ({
    userId: m.id,
    title: "Important Team Restricted Day",
    message: `Your team has an important meeting on this date. Please avoid requesting leave as your presence is required for team activities.`,
    link: m.role === "MANAGER" ? "/manager/notifications" : "/staff/notifications",
  }));
  if (notifications.length > 0) {
    await prisma.notification.createMany({ data: notifications });
    revalidatePath("/staff/notifications");
    revalidatePath("/manager/notifications");
  }

  revalidatePath("/manager/calendar");
  revalidatePath("/manager/dashboard");
  revalidatePath("/staff/calendar");
  revalidatePath("/staff/leave");

  try {
    broadcastEvent("restricted:updated", { updated });
  } catch (error) {
    // best-effort
  }

  return { success: true, updated };
}

export async function deleteManagerRestrictedDate(id: string) {
  const session = await requireManager();
  const existing = await prisma.restrictedDate.findUnique({ where: { id } });
  if (!existing) throw new Error("Restricted date not found.");
  if (existing.managerId !== session.user.id) throw new Error("Unauthorized to delete this restricted date.");

  await prisma.restrictedDate.delete({ where: { id } });

  await createAuditLog({
    actorId: session.user.id,
    action: "DELETE",
    entityType: "RESTRICTED_DATE",
    entityId: id,
    details: `Manager removed restricted date ${existing.name} for team ${existing.teamName}`,
  });

  revalidatePath("/manager/calendar");
  revalidatePath("/manager/dashboard");
  revalidatePath("/staff/calendar");
  revalidatePath("/staff/leave");

  try {
    broadcastEvent("restricted:deleted", { id });
  } catch (error) {
    // best-effort
  }

  return { success: true };
}
