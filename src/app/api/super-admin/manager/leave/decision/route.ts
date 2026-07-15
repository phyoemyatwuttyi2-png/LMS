export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import sendEmail from "@/lib/mailer";
import { getLeaveTypesForBalance, getDeductionLeaveType } from "@/lib/leaveUtils";
import { syncLeaveBalancesForUser } from "@/lib/leaveEntitlements";
import { revalidatePath } from "next/cache";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const body = await req.json();
  const { requestId, action, reason, remarks } = body;
  if (!requestId || !action) return NextResponse.json({ error: "Missing parameters" }, { status: 400 });

  const request = await prisma.leaveRequest.findUnique({ where: { id: requestId }, include: { user: true } });
  if (!request) return NextResponse.json({ error: "Request not found" }, { status: 404 });

  const approvableRequesterRoles = ["MANAGER", "HR_HOD"];
  if (!approvableRequesterRoles.includes(request.user?.role)) {
    return NextResponse.json(
      { error: "Super Admin can only approve or reject leave requests submitted by Managers or HR HODs." },
      { status: 403 }
    );
  }

  let status = request.status;
  if (action === "APPROVE") status = "APPROVED";
  else if (action === "REJECT") status = "REJECTED";
  else if (action === "REQUEST_INFO") status = "PENDING";

  const updateData: any = {
    status,
    managerNotes: `${request.managerNotes || ""}${action === "REJECT" ? `rejectionReason:${reason || ""};` : ""}${remarks ? `remarks:${remarks};` : ""}`,
    reviewedBy: session.user.id,
    reviewedAt: new Date(),
  };

  if (action === "REJECT") {
    updateData.rejectionReason = reason || null;
    updateData.rejectionRemarks = remarks || null;
  } else {
    updateData.rejectionReason = null;
    updateData.rejectionRemarks = null;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.leaveRequest.update({ where: { id: requestId }, data: updateData });

    const shouldDeduct = action === "APPROVE" && request.status !== "APPROVED";
    const shouldRestore = request.status === "APPROVED" && action !== "APPROVE";

    if (shouldDeduct || shouldRestore) {
      const balanceLeaveType = getDeductionLeaveType(request.leaveType);
      const requestYear = request.startDate ? new Date(request.startDate).getFullYear() : new Date().getFullYear();
      const yearStart = new Date(requestYear, 0, 1);
      const yearEnd = new Date(requestYear, 11, 31, 23, 59, 59, 999);

      const approvedTotal = await tx.leaveRequest.aggregate({
        _sum: { totalDays: true },
        where: {
          userId: request.userId,
          leaveType: { in: getLeaveTypesForBalance(request.leaveType) },
          status: "APPROVED",
          startDate: { lte: yearEnd },
          endDate: { gte: yearStart },
        },
      });

      const normalizedUsedDays = Math.max(0, approvedTotal._sum?.totalDays ?? 0);

      await syncLeaveBalancesForUser(tx, request.userId, { joinDate: request.user.joinDate, employmentType: request.user.employmentType, referenceDate: request.startDate as any });

      if (balance) {
        const remainingDays = Math.max(0, balance.allocatedDays + balance.carriedForward - normalizedUsedDays);
        await tx.leaveBalance.update({ where: { id: balance.id }, data: { usedDays: normalizedUsedDays, remainingDays } });
      }

      if (request.leaveType === "MATERNITY") {
        const childbirthChange = shouldDeduct ? 1 : -1;
        await tx.user.update({ where: { id: request.userId }, data: { childbirthCount: childbirthChange > 0 ? { increment: 1 } : { decrement: 1 } } });
        await tx.employeeRecord.updateMany({ where: { employeeId: request.user.employeeId }, data: { childbirthCount: childbirthChange > 0 ? { increment: 1 } : { decrement: 1 } } });
      }
    }

    return saved;
  });

  await prisma.notification.create({ data: { userId: request.user.id, title: `Leave ${status.toLowerCase()}`, message: remarks || reason || `Your leave request has been ${status.toLowerCase()}.` } });

  try {
    const recipient = request.user.email;
    if (recipient) {
      await sendEmail({ to: recipient, subject: `Your leave request was ${action === 'APPROVE' ? 'approved' : action === 'REJECT' ? 'rejected' : 'updated'}`, text: `${session.user.name || 'Super Admin'} ${action === 'APPROVE' ? 'approved' : action === 'REJECT' ? 'rejected' : 'updated'} your leave request.` });
    }
  } catch (e) {}

  try {
    revalidatePath(`/super-admin/manager/leave-approvals`);
    revalidatePath(`/manager/approvals`);
    revalidatePath(`/staff/leave`);
    revalidatePath(`/staff/leave/history`);
    revalidatePath(`/hr-admin/leave-requests`);
  } catch {}

  return NextResponse.json({ success: true, status: updated.status });
}
