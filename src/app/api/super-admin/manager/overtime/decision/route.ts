export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import sendEmail from "@/lib/mailer";
import { grantReplacementLeaveCredit } from "@/lib/overtimeReplacement";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const body = await req.json();
  const { id, action, reason } = body;
  if (!id || !action) return NextResponse.json({ error: "Missing parameters" }, { status: 400 });

  const record = await prisma.overtimeSchedule.findUnique({ where: { id }, include: { user: true } });
  if (!record) return NextResponse.json({ error: "Record not found" }, { status: 404 });

  if (action === "APPROVE") {
    if (record.status !== "REQUESTED") {
      return NextResponse.json({ error: "Only requested overtime can be reviewed." }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.overtimeSchedule.update({ where: { id }, data: { status: "APPROVED" } });
      await grantReplacementLeaveCredit(tx, id);
    });

    await prisma.notification.create({ data: { userId: record.userId, title: "Overtime Approved", message: `Your overtime was approved and one replacement leave day has been credited.`, link: "/staff/leave" } });
    try {
      if (record.user.email) await sendEmail({ to: record.user.email, subject: "Overtime approved", text: `Your overtime request has been approved and one replacement leave day has been credited to your balance.` });
    } catch (e) {
      console.error("Failed to notify user of overtime approval", e);
    }

    return NextResponse.json({ success: true, status: "APPROVED" });
  }

  if (action === "REJECT") {
    await prisma.overtimeSchedule.update({ where: { id }, data: { status: "REJECTED" } });
    await prisma.notification.create({ data: { userId: record.userId, title: "Overtime Rejected", message: `Your overtime request was rejected.${reason ? ` Reason: ${reason}` : ""}` } });
    try { if (record.user.email) await sendEmail({ to: record.user.email, subject: "Overtime rejected", text: `Your overtime request was rejected.${reason ? ` Reason: ${reason}` : ""}` }); } catch(e){}
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
