export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import sendEmail from "@/lib/mailer";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const body = await req.json();
  const { reportId, action, reason } = body;
  if (!reportId || !action) return NextResponse.json({ error: "Missing parameters" }, { status: 400 });

  const report = await prisma.reportSubmission.findUnique({ where: { id: reportId }, include: { user: true } });
  if (!report) return NextResponse.json({ error: "Report not found" }, { status: 404 });

  let status = report.status;
  if (action === "APPROVE") status = "APPROVED";
  else if (action === "REJECT") status = "REJECTED";

  await prisma.reportSubmission.update({ where: { id: reportId }, data: { status } });
  await prisma.notification.create({ data: { userId: report.userId, title: `Report ${status.toLowerCase()}`, message: reason || `Your report has been ${status.toLowerCase()}.` } });
  try { if (report.user.email) await sendEmail({ to: report.user.email, subject: `Your report was ${status.toLowerCase()}`, text: reason || `Your report has been ${status.toLowerCase()}.` }); } catch(e){}

  return NextResponse.json({ success: true, status });
}
