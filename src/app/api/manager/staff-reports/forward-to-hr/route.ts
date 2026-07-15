export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import sendEmail from "@/lib/mailer";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await req.json();
  const reportId = body?.reportId as string;
  if (!reportId) {
    return NextResponse.json({ error: "Missing reportId" }, { status: 400 });
  }

  const manager = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { headedDepartment: true },
  });

  if (!manager?.headedDepartment) {
    return NextResponse.json({ error: "Manager department not found" }, { status: 403 });
  }

  const report = await prisma.reportSubmission.findUnique({
    where: { id: reportId },
    include: { user: true },
  });

  if (!report) {
    return NextResponse.json({ error: "Report not found" }, { status: 404 });
  }

  if (report.status === "SENT_TO_HR") {
    return NextResponse.json({ error: "Report already forwarded" }, { status: 400 });
  }

  if (report.user.departmentId !== manager.headedDepartment.id && report.managerId !== manager.id) {
    return NextResponse.json({ error: "Not permitted" }, { status: 403 });
  }

  const superAdmin = await prisma.user.findFirst({ where: { role: "SUPER_ADMIN", isActive: true } });
  if (!superAdmin) {
    return NextResponse.json({ error: "Super Admin recipient not found" }, { status: 500 });
  }

  const updatedReport = await prisma.reportSubmission.update({
    where: { id: reportId },
    data: {
      status: "SENT_TO_HR",
      managerId: superAdmin.id,
    },
  });

  await prisma.notification.create({
    data: {
      userId: superAdmin.id,
      title: "Staff report forwarded",
      message: `${report.user.name}'s report was forwarded for Super Admin review.`,
      link: "/super-admin/reports",
    },
  });

  try {
    if (superAdmin.email) {
      await sendEmail({
        to: superAdmin.email,
        subject: `Staff report forwarded: ${updatedReport.title}`,
        text: `${manager.name || "A manager"} forwarded a report from ${report.user.name} for Super Admin review.

Title: ${updatedReport.title}
Submission Date: ${new Date(updatedReport.createdAt).toLocaleString()}

View: ${process.env.APP_URL || "http://localhost:3000"}/super-admin/reports`,
      });
    }
  } catch (error) {
    // best effort
    console.error("Failed to send Super Admin notification email", error);
  }

  try {
    revalidatePath("/manager/staff-reports");
    revalidatePath("/super-admin/reports");
  } catch (error) {
    // ignore
  }

  return NextResponse.json({ success: true });
}
