"use server";

import { revalidatePath } from "next/cache";
import { broadcastEvent } from "@/lib/calendarBus";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { requireHrAdmin, isHrAdmin, isHrUser } from "@/lib/session";
import { createAuditLog } from "@/lib/audit";
import { formatDate, parseDateInput } from "@/lib/utils";

export async function createCompanyHoliday(name: string, dateStr: string, description?: string) {
  const session = await requireHrAdmin();

  if (!name || !dateStr) {
    throw new Error("Holiday name and date are required.");
  }

  const parsedDate = parseDateInput(dateStr);
  if (!parsedDate) {
    throw new Error("Invalid date provided.");
  }

  const date = parsedDate;

  const existing = await prisma.companyHoliday.findUnique({
    where: { date },
  });

  if (existing) {
    throw new Error(`A company holiday is already configured for ${formatDate(date)}.`);
  }

  const holiday = await prisma.companyHoliday.create({
    data: {
      name,
      date,
      description: description || null,
    },
  });

  await createAuditLog({
    actorId: session.user.id,
    action: "CREATE",
    entityType: "COMPANY_HOLIDAY",
    entityId: holiday.id,
    details: `HR Admin added company holiday: ${name} on ${formatDate(date)}`,
  });

  revalidatePath("/hr-admin/calendar");
  revalidatePath("/staff/calendar");

  const holidayRecipients = await prisma.user.findMany({
    where: {
      role: { in: ["EMPLOYEE", "MANAGER"] },
      isActive: true,
    },
  });

  const holidayNotifications = holidayRecipients.map((user) => ({
    userId: user.id,
    title: "New Public Holiday Added",
    message: `A public holiday "${name}" has been added on ${formatDate(date)}. Please plan leave requests accordingly.`,
    link:
      user.role === "MANAGER"
        ? "/manager/notifications"
        : "/staff/notifications",
  }));

  if (holidayNotifications.length > 0) {
    await prisma.notification.createMany({ data: holidayNotifications });
    revalidatePath("/staff/notifications");
    revalidatePath("/manager/notifications");
  }

  try {
    broadcastEvent("holiday:created", { holiday });
  } catch (e) {
    // best-effort
  }

  return { success: true, holiday };
}

export async function deleteCompanyHoliday(id: string) {
  const session = await requireHrAdmin();

  const holiday = await prisma.companyHoliday.findUnique({ where: { id } });
  if (!holiday) {
    throw new Error("Company holiday not found.");
  }

  await prisma.companyHoliday.delete({
    where: { id },
  });

  await createAuditLog({
    actorId: session.user.id,
    action: "DELETE",
    entityType: "COMPANY_HOLIDAY",
    entityId: id,
    details: `HR Admin deleted company holiday: ${holiday.name} on ${formatDate(holiday.date)}`,
  });

  revalidatePath("/hr-admin/calendar");
  revalidatePath("/staff/calendar");

  try {
    broadcastEvent("holiday:deleted", { id });
  } catch (e) {}

  return { success: true };
}

// Unified restricted dates management for HR and Managers
export async function createRestrictedDate(
  name: string,
  dateStr: string,
  description?: string,
  teamName?: string,
  priority?: number
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) throw new Error("Unauthenticated");

  const isHr = isHrUser(session as any);
  const isManager = session.user.role === "MANAGER";

  if (!isHr && !isManager) {
    throw new Error("Unauthorized to manage restricted dates.");
  }

  if (!name || !dateStr) throw new Error("Name and date are required.");
  const parsedDate = parseDateInput(dateStr);
  if (!parsedDate) throw new Error("Invalid date provided.");
  const date = parsedDate;

  let finalTeamName = teamName?.toString().trim() || null;

  if (isHr) {
    // HR restricted dates are global and appear on all staff and manager calendars.
    finalTeamName = null;
  } else if (isManager) {
    // Force team name to manager's department only.
    const manager = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { headedDepartment: true }
    });
    if (!manager?.departmentName && !manager?.headedDepartment) {
      throw new Error("Manager must be head of a department to restrict dates.");
    }
    finalTeamName = manager.departmentName || manager.headedDepartment?.name || null;
  }

  // Check unique date conflict
  const existing = await prisma.restrictedDate.findUnique({
    where: { date }
  });

  let restricted;
  let auditAction: "CREATE" | "UPDATE" = "CREATE";
  let eventName: "restricted:created" | "restricted:updated" = "restricted:created";

  if (existing) {
    if (!isHr) {
      throw new Error(`A restricted date is already configured for ${formatDate(date)}.`);
    }

    const existingCreator = existing.managerId
      ? await prisma.user.findUnique({
          where: { id: existing.managerId },
          select: { role: true },
        })
      : null;
    const existingIsManagerCreated = existingCreator?.role === "MANAGER";

    if (!existingIsManagerCreated) {
      throw new Error(`A restricted date is already configured for ${formatDate(date)}.`);
    }

    restricted = await prisma.restrictedDate.update({
      where: { id: existing.id },
      data: {
        name,
        date,
        description: description || null,
        teamName: finalTeamName,
        managerId: isManager ? session.user.id : null,
        priority: priority || 0,
      },
    });

    auditAction = "UPDATE";
    eventName = "restricted:updated";
  } else {
    restricted = await prisma.restrictedDate.create({
      data: {
        name,
        date,
        description: description || null,
        teamName: finalTeamName,
        managerId: isManager ? session.user.id : null,
        priority: priority || 0,
      },
    });
  }

  await createAuditLog({
    actorId: session.user.id,
    action: auditAction,
    entityType: "RESTRICTED_DATE",
    entityId: restricted.id,
    details: `${session.user.role} ${auditAction === "CREATE" ? "created" : "updated"} restricted date: ${name} on ${formatDate(date)}${finalTeamName ? ` for team ${finalTeamName}` : ""}`,
  });

  // Notify members
  let targetUsers = [];
  if (finalTeamName) {
    targetUsers = await prisma.user.findMany({
      where: { departmentName: finalTeamName, isActive: true }
    });
  } else {
    // Company-wide restricted date: notify all active staff
    targetUsers = await prisma.user.findMany({
      where: { role: { in: ["EMPLOYEE", "MANAGER", "HR_ADMIN", "HR_HOD"] }, isActive: true }
    });
  }

  const notifications = targetUsers.map((u) => ({
    userId: u.id,
    title: "Important Restricted Leave Day",
    message: `The date ${formatDate(date)} has been marked as restricted: "${name}". Leave requests on this day are restricted.`,
    link:
      u.role === "MANAGER"
        ? "/manager/notifications"
        : u.role === "HR_ADMIN" || u.role === "HR_HOD"
        ? "/hr-admin/notifications"
        : "/staff/notifications",
  }));

  if (notifications.length > 0) {
    await prisma.notification.createMany({ data: notifications });
    revalidatePath("/staff/notifications");
    revalidatePath("/manager/notifications");
    revalidatePath("/hr-admin/notifications");
  }

  revalidatePath("/hr-admin/calendar");
  revalidatePath("/manager/calendar");
  revalidatePath("/manager/dashboard");
  revalidatePath("/staff/calendar");
  revalidatePath("/staff/leave");

  try {
    broadcastEvent(eventName, eventName === "restricted:created" ? { restricted } : { updated: restricted });
  } catch (e) {}

  return { success: true, restricted };
}

export async function deleteRestrictedDate(id: string) {
  const session = await getServerSession(authOptions);
  if (!session?.user) throw new Error("Unauthenticated");

  const isHr = isHrUser(session as any);
  const isManager = session.user.role === "MANAGER";

  if (!isHr && !isManager) {
    throw new Error("Unauthorized to manage restricted dates.");
  }

  const existing = await prisma.restrictedDate.findUnique({ where: { id } });
  if (!existing) throw new Error("Restricted date not found.");

  if (isManager && existing.managerId !== session.user.id) {
    throw new Error("Unauthorized to delete this restricted date.");
  }

  await prisma.restrictedDate.delete({ where: { id } });

  await createAuditLog({
    actorId: session.user.id,
    action: "DELETE",
    entityType: "RESTRICTED_DATE",
    entityId: id,
    details: `${session.user.role} removed restricted date: ${existing.name}`,
  });

  revalidatePath("/hr-admin/calendar");
  revalidatePath("/manager/calendar");
  revalidatePath("/manager/dashboard");
  revalidatePath("/staff/calendar");
  revalidatePath("/staff/leave");

  try {
    broadcastEvent("restricted:deleted", { id });
  } catch (e) {}

  return { success: true };
}

export async function updateRestrictedDate(
  id: string,
  name: string,
  dateStr: string,
  description?: string,
  teamName?: string,
  priority?: number
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) throw new Error("Unauthenticated");

  const isHr = isHrUser(session as any);
  const isManager = session.user.role === "MANAGER";

  if (!isHr && !isManager) {
    throw new Error("Unauthorized to manage restricted dates.");
  }

  if (!id || !name || !dateStr) throw new Error("ID, name, and date are required.");
  const parsedDate = parseDateInput(dateStr);
  if (!parsedDate) throw new Error("Invalid date provided.");
  const date = parsedDate;

  const existing = await prisma.restrictedDate.findUnique({ where: { id } });
  if (!existing) throw new Error("Restricted date not found.");

  if (isManager && existing.managerId !== session.user.id) {
    throw new Error("Unauthorized to edit this restricted date.");
  }

  let finalTeamName = teamName?.toString().trim() || null;
  if (isHr) {
    finalTeamName = null;
  } else if (isManager) {
    const manager = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { headedDepartment: true }
    });
    if (!manager?.headedDepartment) {
      throw new Error("Manager must be head of a department to restrict dates.");
    }
    finalTeamName = manager.headedDepartment.name;
  }

  const conflict = await prisma.restrictedDate.findFirst({
    where: { date, NOT: { id } }
  });
  if (conflict) {
    throw new Error(`A different restricted date is already configured for ${formatDate(date)}.`);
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
    details: `${session.user.role} updated restricted date: ${name} on ${formatDate(date)}${finalTeamName ? ` for team ${finalTeamName}` : ""}`,
  });

  revalidatePath("/hr-admin/calendar");
  revalidatePath("/manager/calendar");
  revalidatePath("/manager/dashboard");
  revalidatePath("/staff/calendar");
  revalidatePath("/staff/leave");

  try {
    broadcastEvent("restricted:updated", { updated });
  } catch (e) {}

  return { success: true, updated };
}
