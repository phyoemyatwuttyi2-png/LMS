import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getLeaveTypeDisplayName } from "@/lib/leaveEntitlements";
import { requireSuperAdmin } from "@/lib/session";
import sendEmail from "@/lib/mailer";

export async function POST(req: Request) {
  try {
    await requireSuperAdmin();

    let updatedLeaves = 0;
    let updatedReports = 0;

    // Backfill leave requests
    const leaves = await prisma.leaveRequest.findMany({ where: { managerId: { equals: null } }, include: { user: { include: { department: true } } } });
    for (const lr of leaves) {
      const dept = lr.user.department;
      const mgrId = dept?.headId ?? null;
      if (!mgrId) continue;
      await prisma.leaveRequest.update({ where: { id: lr.id }, data: { managerId: mgrId } });
      // create notification
      await prisma.notification.create({ data: { userId: mgrId, title: `Leave request from ${lr.user.name}`, message: `${lr.user.name} submitted a ${getLeaveTypeDisplayName(lr.leaveType)} leave request (${lr.totalDays} day(s)).`, link: `/manager/approvals` } });
      // email
      try {
        const manager = await prisma.user.findUnique({ where: { id: mgrId } });
        if (manager?.email) {
          await sendEmail({ to: manager.email, subject: `Leave request from ${lr.user.name}`, text: `${lr.user.name} submitted a ${getLeaveTypeDisplayName(lr.leaveType)} leave request (${lr.totalDays} day(s)). Review: ${process.env.APP_URL || "http://localhost:3000"}/manager/approvals` });
        }
      } catch {
        /* best-effort */
      }
      updatedLeaves++;
    }

    // Backfill report submissions (fetch with include then filter in JS to avoid nullable filter typing issues)
    const reports = await prisma.reportSubmission.findMany({ include: { user: { include: { department: true } } } });
    for (const r of reports) {
      if (r.managerId) continue;
      const dept = (r as any).user?.department;
      const mgrId = dept?.headId ?? null;
      if (!mgrId) continue;
      await prisma.reportSubmission.update({ where: { id: r.id }, data: { managerId: mgrId } });
      const userObj = (r as any).user;
      await prisma.notification.create({ data: { userId: mgrId, title: `Report submitted by ${userObj?.name ?? 'Staff'}`, message: `${userObj?.name ?? 'A staff member'} submitted a report for your review.`, link: `/manager/approvals` } });
      try {
        const manager = await prisma.user.findUnique({ where: { id: mgrId } });
        if (manager?.email) {
          await sendEmail({ to: manager.email, subject: `Report submitted: ${userObj?.name ?? 'Staff'}`, text: `${userObj?.name ?? 'A staff member'} submitted a report for your review. Review: ${process.env.APP_URL || "http://localhost:3000"}/manager/approvals` });
        }
      } catch {}
      updatedReports++;
    }

    return NextResponse.json({ success: true, updatedLeaves, updatedReports });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || String(err) }, { status: 500 });
  }
}
