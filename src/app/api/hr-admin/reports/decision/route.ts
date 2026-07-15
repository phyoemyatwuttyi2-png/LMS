export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import sendEmail from "@/lib/mailer";
import { isHrHeadOfDepartment } from "@/lib/session";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  }

  const isHod = await isHrHeadOfDepartment(session);
  if (!isHod) {
    return NextResponse.json({ error: "Only HR HOD can review HR reports." }, { status: 403 });
  }

  const body = await req.json();
  const { reportId, action, reason } = body;
  if (!reportId || !action) {
    return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
  }

  const report = await prisma.reportSubmission.findUnique({
    where: { id: reportId },
    include: { user: true },
  });

  if (!report) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  if (report.managerId !== session.user.id) {
    return NextResponse.json({ error: "You do not have permission to review this report." }, { status: 403 });
  }

  if (report.status !== "SUBMITTED") {
    return NextResponse.json({ error: "Only submitted reports can be reviewed." }, { status: 400 });
  }

  if (report.user.role !== "HR_ADMIN") {
    return NextResponse.json({ error: "Invalid report type for this approval flow." }, { status: 400 });
  }

  const now = new Date();
  let status = report.status;
  if (action === "APPROVE") {
    status = "APPROVED";
  } else if (action === "REJECT") {
    if (!reason || !reason.trim()) {
      return NextResponse.json({ error: "Rejection reason is required." }, { status: 400 });
    }
    status = "REJECTED";
  } else {
    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  }

  await prisma.reportSubmission.update({
    where: { id: reportId },
    data: {
      status,
      reviewerId: session.user.id,
      reviewNotes: reason?.trim() || undefined,
      reviewedAt: now,
    },
  });

  await prisma.notification.create({
    data: {
      userId: report.userId,
      title: `HR report ${status.toLowerCase()}`,
      message: reason ? `${status} by HR HOD. Reason: ${reason}` : `Your HR report has been ${status.toLowerCase()}.`,
      link: "/hr-admin/reports",
    },
  });

  try {
    if (report.user.email) {
      await sendEmail({
        to: report.user.email,
        subject: `HR report ${status.toLowerCase()}`,
        text: reason ? `Your report has been ${status.toLowerCase()}. Reason: ${reason}` : `Your report has been ${status.toLowerCase()}.`,
      });
    }
  } catch (err) {
    console.error("Failed to send HR report review email", err);
  }

  return NextResponse.json({ success: true, status });
}
