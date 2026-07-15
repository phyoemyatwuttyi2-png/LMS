export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import sendEmail from "@/lib/mailer";

export async function POST(req: Request) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const form = await req.formData();
  const dateStr = form.get("date") as string;
  const startTime = form.get("startTime") as string;
  const endTime = form.get("endTime") as string;
  const projectTitle = (form.get("projectTitle") as string) || null;
  const reason = (form.get("reason") as string) || null;

  if (!dateStr || !startTime || !endTime) return NextResponse.json({ error: "Missing parameters" }, { status: 400 });

  const start = new Date(`${dateStr}T${startTime}`);
  const end = new Date(`${dateStr}T${endTime}`);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return NextResponse.json({ error: "Invalid date/time" }, { status: 400 });

  const totalHours = Math.round(((end.getTime() - start.getTime()) / 3600000) * 100) / 100;

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, include: { department: true } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  // Route staff overtime requests to HR (HR HOD) when available; otherwise fall back to department head.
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
      select: { id: true, email: true, name: true },
      orderBy: { createdAt: "asc" },
    });
    if (hrHead) managerIdToSave = hrHead.id;
  }

  if (!managerIdToSave) managerIdToSave = user.department?.headId ?? null;
  if (!managerIdToSave) return NextResponse.json({ error: "Unable to locate your department manager or HR. Please contact HR." }, { status: 400 });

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

  await prisma.notification.create({ data: { userId: managerIdToSave, title: `Overtime request from ${user.name}`, message: `${user.name} requested overtime on ${dateStr} (${totalHours}h).`, link: "/manager/overtime" } });
  try {
    const manager = await prisma.user.findUnique({ where: { id: managerIdToSave }, select: { email: true } });
    if (manager?.email) {
      await sendEmail({
        to: manager.email,
        subject: `Overtime request from ${user.name}`,
        text: `${user.name} requested overtime on ${dateStr} (${totalHours}h).\n\nReview it here: ${process.env.APP_URL || 'http://localhost:3000'}/manager/overtime`,
      });
    }
  } catch (err) {
    console.error('overtime request manager email failed', err);
  }

  try { /* best-effort revalidation */ } catch {}

  return NextResponse.json({ success: true, id: created.id });
}
