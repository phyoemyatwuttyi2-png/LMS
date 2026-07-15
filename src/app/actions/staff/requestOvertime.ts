"use server";

import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function requestOvertime(formData: FormData) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user) throw new Error("Unauthorized");

  const dateStr = formData.get("date") as string;
  const startTime = formData.get("startTime") as string;
  const endTime = formData.get("endTime") as string;
  const projectTitle = (formData.get("projectTitle") as string) || null;
  const reason = (formData.get("reason") as string) || null;

  const start = new Date(`${dateStr}T${startTime}`);
  const end = new Date(`${dateStr}T${endTime}`);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) throw new Error("Invalid date/time");

  const totalHours = Math.round(((end.getTime() - start.getTime()) / 3600000) * 100) / 100;

  // Determine manager to assign for the request.
  // For staff-level submitters, route overtime requests to HR (HR HOD) if available.
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, include: { department: true } });
  if (!user) throw new Error("User not found");

  let managerIdToSave: string | null = null;
  if ((user.role || "").toUpperCase() === "EMPLOYEE" || (user.role || "").toUpperCase() === "STAFF") {
    const hrHead = await prisma.user.findFirst({
      where: {
        isActive: true,
        OR: [
          { role: "HR_HOD" },
          { position: { contains: "hr hod" } },
          { position: { contains: "hr head" } },
        ],
      },
      select: { id: true },
      orderBy: { createdAt: "asc" },
    });
    if (hrHead) managerIdToSave = hrHead.id;
  }

  if (!managerIdToSave) managerIdToSave = user.department?.headId ?? null;
  if (!managerIdToSave) {
    throw new Error("Unable to locate your department manager or HR. Please contact HR.");
  }

  // Create overtime request record
  const created = await prisma.overtimeSchedule.create({
    data: {
      userId: session.user.id,
      managerId: managerIdToSave,
      startDateTime: start,
      endDateTime: end,
      totalHours,
      projectTitle: projectTitle?.trim() || null,
      status: "REQUESTED",
    },
  });

  // Notify department manager only
  await prisma.notification.create({
    data: {
      userId: managerIdToSave,
      title: `Overtime request from ${user?.name || "Staff"}`,
      message: `${user?.name || "Staff"} requested overtime on ${dateStr} (${totalHours}h).` + (reason ? ` Reason: ${reason}` : ""),
      link: `/manager/overtime`,
    },
  });

  try { revalidatePath(`/staff/overtime`); revalidatePath(`/manager/overtime`); } catch {}

  return { success: true, id: created.id };
}
