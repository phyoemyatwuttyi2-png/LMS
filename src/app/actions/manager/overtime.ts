"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { grantReplacementLeaveCredit } from "@/lib/overtimeReplacement";

export async function createOvertime(formData: FormData) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== "MANAGER") throw new Error("Unauthorized");

  const userId = formData.get("employeeId") as string;
  const dateStr = formData.get("date") as string;
  const startTime = formData.get("startTime") as string;
  const endTime = formData.get("endTime") as string;
  const projectTitle = (formData.get("projectTitle") as string) || null;

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new Error("Employee not found");

  const start = new Date(`${dateStr}T${startTime}`);
  const end = new Date(`${dateStr}T${endTime}`);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) throw new Error("Invalid date/time");

  // check overlapping approved leave
  const overlappingLeave = await prisma.leaveRequest.findFirst({
    where: {
      userId: user.id,
      status: "APPROVED",
      AND: [
        { startDate: { lte: end } },
        { endDate: { gte: start } },
      ],
    },
  });
  if (overlappingLeave) throw new Error("Selected time overlaps with an approved leave request");

  // check overlapping existing overtime
  const overlappingOvertime = await prisma.overtimeSchedule.findFirst({
    where: {
      userId: user.id,
      status: { not: "CANCELLED" },
      AND: [
        { startDateTime: { lte: end } },
        { endDateTime: { gte: start } },
      ],
    },
  });
  if (overlappingOvertime) throw new Error("Selected time overlaps with an existing overtime schedule");

  const totalHours = Math.round(((end.getTime() - start.getTime()) / 3600000) * 100) / 100;

  await prisma.overtimeSchedule.create({
    data: {
      userId: user.id,
      managerId: session.user.id,
      startDateTime: start,
      endDateTime: end,
      totalHours,
      projectTitle: projectTitle?.trim() || null,
      status: "SCHEDULED",
    },
  });

  // create notification for the staff
  await prisma.notification.create({
    data: {
      userId: user.id,
      title: "Overtime Assigned",
      message: `You have been assigned overtime on ${dateStr} from ${startTime} to ${endTime} (${totalHours}h).`,
      link: "/staff/notifications",
    },
  });

  // revalidate manager overtime page
  try {
    revalidatePath("/manager/overtime");
  } catch (e) {}
}

export async function cancelOvertime(formData: FormData) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") throw new Error("Unauthorized");

  const id = formData.get("id") as string;
  const overtime = await prisma.overtimeSchedule.findUnique({ where: { id } });
  if (!overtime) throw new Error("Record not found");
  if (overtime.managerId !== session.user.id) throw new Error("Not permitted");

  await prisma.overtimeSchedule.update({ where: { id }, data: { status: "CANCELLED" } });

  await prisma.notification.create({
    data: {
      userId: overtime.userId,
      title: "Overtime Cancelled",
      message: `Your overtime scheduled on ${overtime.startDateTime.toISOString()} was cancelled by your manager.`,
      link: "/staff/notifications",
    },
  });

  try {
    revalidatePath("/manager/overtime");
  } catch (e) {}
}

export async function updateOvertime(formData: FormData) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") throw new Error("Unauthorized");

  const id = formData.get("id") as string;
  const dateStr = formData.get("date") as string;
  const startTime = formData.get("startTime") as string;
  const endTime = formData.get("endTime") as string;

  const overtime = await prisma.overtimeSchedule.findUnique({ where: { id } });
  if (!overtime) throw new Error("Record not found");
  if (overtime.managerId !== session.user.id) throw new Error("Not permitted");

  const start = new Date(`${dateStr}T${startTime}`);
  const end = new Date(`${dateStr}T${endTime}`);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) throw new Error("Invalid date/time");

  // check overlapping approved leave
  const overlappingLeave = await prisma.leaveRequest.findFirst({
    where: {
      userId: overtime.userId,
      status: "APPROVED",
      AND: [
        { startDate: { lte: end } },
        { endDate: { gte: start } },
      ],
    },
  });
  if (overlappingLeave) throw new Error("Selected time overlaps with an approved leave request");

  // check overlapping existing overtime (exclude current)
  const overlappingOvertime = await prisma.overtimeSchedule.findFirst({
    where: {
      userId: overtime.userId,
      id: { not: id },
      status: { not: "CANCELLED" },
      AND: [
        { startDateTime: { lte: end } },
        { endDateTime: { gte: start } },
      ],
    },
  });
  if (overlappingOvertime) throw new Error("Selected time overlaps with an existing overtime schedule");

  const totalHours = Math.round(((end.getTime() - start.getTime()) / 3600000) * 100) / 100;

  await prisma.overtimeSchedule.update({ where: { id }, data: { startDateTime: start, endDateTime: end, totalHours } });

  await prisma.notification.create({
    data: {
      userId: overtime.userId,
      title: "Overtime Updated",
      message: `Your overtime on ${dateStr} was updated to ${startTime}-${endTime} (${totalHours}h).`,
      link: "/staff/notifications",
    },
  });

  try {
    revalidatePath("/manager/overtime");
  } catch (e) {}
}

export async function approveOvertime(formData: FormData) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") throw new Error("Unauthorized");

  const id = formData.get("id") as string;
  const overtime = await prisma.overtimeSchedule.findUnique({ where: { id } });
  if (!overtime) throw new Error("Record not found");
  if (overtime.managerId !== session.user.id) throw new Error("Not permitted");
  if (overtime.status !== "SCHEDULED") throw new Error("Only scheduled overtime can be approved.");

  await prisma.$transaction(async (tx) => {
    await tx.overtimeSchedule.update({ where: { id }, data: { status: "APPROVED" } });
    await grantReplacementLeaveCredit(tx, id);
  });

  await prisma.notification.create({ data: { userId: overtime.userId, title: "Overtime Approved", message: `Your overtime on ${overtime.startDateTime.toISOString()} was approved.`, link: "/staff/overtime" } });

  try { revalidatePath("/manager/overtime"); revalidatePath("/staff/overtime"); } catch {}
}

export async function rejectOvertime(formData: FormData) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") throw new Error("Unauthorized");

  const id = formData.get("id") as string;
  const reason = (formData.get("reason") as string) || null;
  const overtime = await prisma.overtimeSchedule.findUnique({ where: { id } });
  if (!overtime) throw new Error("Record not found");
  if (overtime.managerId !== session.user.id) throw new Error("Not permitted");

  await prisma.overtimeSchedule.update({ where: { id }, data: { status: "REJECTED" } });

  await prisma.notification.create({ data: { userId: overtime.userId, title: "Overtime Rejected", message: `Your overtime on ${overtime.startDateTime.toISOString()} was rejected.${reason ? ` Reason: ${reason}` : ""}`, link: "/staff/overtime" } });

  try { revalidatePath("/manager/overtime"); revalidatePath("/staff/overtime"); } catch {}
}
