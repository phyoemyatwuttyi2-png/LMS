export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { summarizeOvertimeSchedulesByDayType, computeApprovedOvertimeBySchedule } from "@/lib/overtime-breakdown";
import { isHoliday } from "@/lib/leaveUtils";
import { isHrUser } from "@/lib/session";
import sendEmail from "@/lib/mailer";
import { grantReplacementLeaveCredit } from "@/lib/overtimeReplacement";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions as any) as any;
  if (!session?.user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const body = await req.json();
  const { id, action, reason } = body;
  if (!id || !action) return NextResponse.json({ error: "Missing parameters" }, { status: 400 });

  if (!isHrUser(session)) return NextResponse.json({ error: "Only HR users can review HR overtime requests." }, { status: 403 });

  const record = await prisma.overtimeSchedule.findUnique({ where: { id }, include: { user: true } });
  if (!record) return NextResponse.json({ error: "Overtime request not found." }, { status: 404 });

  if (record.status !== "REQUESTED") {
    return NextResponse.json({ error: "Only requested overtime can be reviewed." }, { status: 400 });
  }

  if (action === "APPROVE") {
    // Compute per-day-type approved hours and persist them for auditing
    const derived = await computeApprovedOvertimeBySchedule(
      { startDateTime: record.startDateTime, endDateTime: record.endDateTime, totalHours: record.totalHours },
      (date) => isHoliday(date),
    );

    await prisma.$transaction(async (tx) => {
      await tx.overtimeSchedule.update({
        where: { id },
        data: {
          status: "APPROVED",
          approvedWeekdayOvertimeHours: derived.approvedWeekdayOvertimeHours,
          approvedSaturdayOvertimeHours: derived.approvedSaturdayOvertimeHours,
          approvedSundayOvertimeHours: derived.approvedSundayOvertimeHours,
          approvedHolidayOvertimeHours: derived.approvedHolidayOvertimeHours,
        },
      });
      await grantReplacementLeaveCredit(tx, id);
    });

    await prisma.notification.create({ data: {
      userId: record.userId,
      title: "HR Overtime Approved",
      message: `Your HR overtime request for ${new Date(record.startDateTime).toLocaleDateString()} has been approved.`,
      link: "/staff/overtime",
    } });
    try {
      if (record.user.email) {
        await sendEmail({
          to: record.user.email,
          subject: "HR Overtime Approved",
          text: `Your HR overtime request has been approved.`,
        });
      }
    } catch (err) {
      console.error("Failed to notify user of HR overtime approval", err);
    }

    return NextResponse.json({ success: true, status: "APPROVED" });
  }

  if (action === "REJECT") {
    if (!reason || !reason.trim()) {
      return NextResponse.json({ error: "Rejection reason is required." }, { status: 400 });
    }
    await prisma.overtimeSchedule.update({ where: { id }, data: { status: "REJECTED", rejectionReason: reason.trim() } });
    await prisma.notification.create({ data: {
      userId: record.userId,
      title: "HR Overtime Rejected",
      message: `Your HR overtime request was rejected. Reason: ${reason.trim()}`,
    } });
    try {
      if (record.user.email) {
        await sendEmail({
          to: record.user.email,
          subject: "HR Overtime Rejected",
          text: `Your HR overtime request was rejected. Reason: ${reason.trim()}`,
        });
      }
    } catch (err) {
      console.error("Failed to notify user of HR overtime rejection", err);
    }

    return NextResponse.json({ success: true, status: "REJECTED" });
  }

  return NextResponse.json({ error: "Invalid action." }, { status: 400 });
}
