"use server";

import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";
import { revalidatePath } from "next/cache";

export async function getAllNotifications() {
  await requireSuperAdmin();

  return prisma.notification.findMany({
    include: { user: { select: { name: true, email: true, role: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function broadcastNotification(formData: FormData) {
  const session = await requireSuperAdmin();

  const title = (formData.get("title") as string)?.trim();
  const message = (formData.get("message") as string)?.trim();
  const targetRole = formData.get("targetRole") as string;

  if (!title || !message) throw new Error("Title and message are required");

  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      ...(targetRole && targetRole !== "ALL"
        ? { role: targetRole as "HR_ADMIN" | "EMPLOYEE" | "MANAGER" | "SUPER_ADMIN" }
        : {}),
    },
    select: { id: true },
  });

  await prisma.notification.createMany({
    data: users.map((u) => ({
      userId: u.id,
      title,
      message,
      link: "/dashboard",
    })),
  });

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id,
      action: "BROADCAST",
      entityType: "Notification",
      details: `Broadcast: ${title} to ${users.length} users`,
    },
  });

  revalidatePath("/super-admin/notifications");
  return { success: true, count: users.length };
}
