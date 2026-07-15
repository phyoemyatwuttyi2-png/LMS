export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import sendEmail from "@/lib/mailer";
import { revalidatePath } from "next/cache";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const form = await req.formData();
  const employeeId = (form.get("employeeId") as string) || session.user.id;
  const dateStr = form.get("date") as string;
  const startTime = form.get("startTime") as string;
  const endTime = form.get("endTime") as string;
  const projectTitle = (form.get("projectTitle") as string) || null;
  const reason = (form.get("reason") as string) || null;
  const action = (form.get("action") as string) || "submit";

  if (!dateStr || !startTime || !endTime) return NextResponse.json({ error: "Missing parameters" }, { status: 400 });

  const start = new Date(`${dateStr}T${startTime}`);
  const end = new Date(`${dateStr}T${endTime}`);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return NextResponse.json({ error: "Invalid date/time" }, { status: 400 });

  try {
    const totalHours = Math.round(((end.getTime() - start.getTime()) / 3600000) * 100) / 100;
    const status = action === "save" ? "DRAFT" : "REQUESTED";
    const created = await prisma.overtimeSchedule.create({
      data: {
        userId: employeeId,
        managerId: session.user.id,
        startDateTime: start,
        endDateTime: end,
        totalHours,
        projectTitle: projectTitle?.trim() || null,
        status,
      },
    });

    // Notify Super Admin only on request (not draft)
    if (status !== "DRAFT") {
      const superAdmins = await prisma.user.findMany({ where: { role: "SUPER_ADMIN", isActive: true } });
      await Promise.all(superAdmins.map((h) => prisma.notification.create({ data: { userId: h.id, title: `Overtime request by ${session.user.name}`, message: `Overtime requested for employee ${employeeId} on ${dateStr} (${totalHours}h).`, link: "/super-admin/manager/overtime" } })));

      try {
        const emails = superAdmins.map((h) => h.email).filter(Boolean) as string[];
        if (emails.length > 0) await sendEmail({ to: emails, subject: `Overtime request by ${session.user.name}`, text: `${session.user.name} requested overtime for employee ${employeeId} on ${dateStr} (${totalHours}h). Review: ${process.env.APP_URL || "http://localhost:3000"}/super-admin/manager/overtime` });
      } catch {}
    }

    try { revalidatePath("/super-admin/manager/overtime"); revalidatePath("/manager/overtime"); revalidatePath("/manager/notifications"); } catch {}

    return NextResponse.json({ success: true, id: created.id });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || String(err) }, { status: 500 });
  }
}
