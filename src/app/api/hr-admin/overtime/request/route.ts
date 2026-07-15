export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import sendEmail from "@/lib/mailer";
import { isHrHeadOfDepartment } from "@/lib/session";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions as any) as any;
  if (!session?.user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const form = await req.formData();
  const dateStr = form.get("date") as string;
  const startTime = form.get("startTime") as string;
  const endTime = form.get("endTime") as string;
  const projectTitle = (form.get("projectTitle") as string) || null;
  const reason = (form.get("reason") as string) || null;
  const overtimeHours = Number(form.get("overtimeHours") || 0);
  const totalHours = Number(form.get("totalHours") || 0);

  if (!dateStr || !startTime || !endTime) return NextResponse.json({ error: "Missing parameters" }, { status: 400 });

  const start = new Date(`${dateStr}T${startTime}`);
  const end = new Date(`${dateStr}T${endTime}`);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return NextResponse.json({ error: "Invalid date/time" }, { status: 400 });

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const isHod = await isHrHeadOfDepartment(session);
  const targetRole = isHod ? "SUPER_ADMIN" : "HR_HOD";

  const approver = await prisma.user.findFirst({ where: { role: targetRole, isActive: true } });
  if (!approver) {
    return NextResponse.json({ error: `No ${targetRole.replace("_", " ")} available for approval.` }, { status: 500 });
  }

  const created = await prisma.overtimeSchedule.create({
    data: {
      userId: user.id,
      managerId: approver.id,
      startDateTime: start,
      endDateTime: end,
      totalHours: totalHours || Math.max(0, Math.round(((end.getTime() - start.getTime()) / 3600000 - 9) * 100) / 100),
      projectTitle: projectTitle?.trim() || null,
      status: "REQUESTED",
    },
  });

  const notificationLink = isHod ? "/super-admin/manager/overtime" : "/hr-admin/overtime";

  await prisma.notification.create({
    data: {
      userId: approver.id,
      title: `Overtime request from ${user.name}`,
      message: `${user.name} requested overtime on ${dateStr} (${created.totalHours}h).`,
      link: notificationLink,
    },
  });

  try {
    if (approver.email) {
      await sendEmail({
        to: approver.email,
        subject: `Overtime request from ${user.name}`,
        text: `${user.name} requested overtime on ${dateStr} (${created.totalHours}h). Review it here: ${process.env.APP_URL || "http://localhost:3000"}${notificationLink}`,
      });
    }
  } catch (err) {
    console.error("HR overtime request email failed", err);
  }

  return NextResponse.json({ success: true, id: created.id });
}
