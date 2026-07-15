export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrUser, isHrManager, isHrHeadOfDepartment } from "@/lib/session";
import { isHrDepartment } from "@/lib/departmentHelpers";
import { getLeaveTypesForBalance, getDeductionLeaveType } from "@/lib/leaveUtils";
import { syncLeaveBalancesForUser } from "@/lib/leaveEntitlements";
import sendEmail from "@/lib/mailer";
import { revalidatePath } from "next/cache";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });

  const body = await req.json();
  const { requestId, action, reason, remarks } = body;
  if (!requestId || !action) return NextResponse.json({ error: "Missing parameters" }, { status: 400 });

  const request = await prisma.leaveRequest.findUnique({ where: { id: requestId }, include: { user: true } });
  if (!request) return NextResponse.json({ error: "Request not found" }, { status: 404 });

  // If the leave request was submitted by an HR HOD, only Super Admin may act on it.
  if (request.user?.role === "HR_HOD" && session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const actor = await prisma.user.findUnique({ where: { email: session.user.email }, include: { headedDepartment: true } });
  const isHr = isHrUser(session);
  const isHrManagerUser = isHrManager(session);
  const isHrHead = await isHrHeadOfDepartment(session);
  const employeeIsHrDepartment = isHrDepartment(request.user.departmentName);
  const isAssignedManager = actor?.id && request.managerId && actor.id === request.managerId;
  const isSameDepartmentManager = Boolean(
    (actor?.departmentId && request.user.departmentId && actor.departmentId === request.user.departmentId) ||
    (actor?.departmentName && request.user.departmentName && actor.departmentName === request.user.departmentName)
  );

  // If actor is an HR user, they can act on non-HR staff.
  // Only require HR HOD privileges when the leave request belongs to an HR department user.
  if (isHr) {
    if (employeeIsHrDepartment && !isHrHead) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
  }

  if (isHrManagerUser && !employeeIsHrDepartment) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const canAct = isHr || isHrManagerUser || isAssignedManager || isSameDepartmentManager;
  if (!canAct) return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  let status = request.status;
  if (action === "APPROVE") status = "APPROVED";
  else if (action === "REJECT") status = "REJECTED";
  else if (action === "REQUEST_INFO") status = "PENDING";

  const managerNotes = `${request.managerNotes || ""}${action === "REJECT" ? `rejectionReason:${reason || ""};` : ""}${remarks ? `remarks:${remarks};` : ""}`;

  const updateData: any = {
    status,
    managerNotes,
    reviewedBy: actor?.id || session.user.id,
    reviewedAt: new Date(),
  };

  const requestLeaveType = request.leaveType === "UNPAID" ? "UNPAID_MEDICAL" : request.leaveType;
  if (request.leaveType === "UNPAID") {
    updateData.leaveType = requestLeaveType;
  }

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
      // If the request targets a calendar year, compute used days and balances scoped to that year.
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

      // Ensure leave balances are computed for the selected leave request date
      await syncLeaveBalancesForUser(tx, request.userId, { joinDate: request.user.joinDate, employmentType: request.user.employmentType, referenceDate: request.startDate as any });
      let balance = await tx.leaveBalance.findUnique({ where: { userId_leaveType: { userId: request.userId, leaveType: balanceLeaveType } } });

      if (balance) {
        const remainingDays = Math.max(0, balance.allocatedDays + balance.carriedForward - normalizedUsedDays);
        await tx.leaveBalance.update({
          where: { id: balance.id },
          data: { usedDays: normalizedUsedDays, remainingDays },
        });
      }

      if (request.leaveType === "MATERNITY") {
        const childbirthChange = shouldDeduct ? 1 : -1;
        await tx.user.update({
          where: { id: request.userId },
          data: {
            childbirthCount: childbirthChange > 0 ? { increment: 1 } : { decrement: 1 },
          },
        });
        await tx.employeeRecord.updateMany({
          where: { employeeId: request.user.employeeId },
          data: {
            childbirthCount: childbirthChange > 0 ? { increment: 1 } : { decrement: 1 },
          },
        });
      }
    }

    return saved;
  });

  await prisma.notification.create({
    data: {
      userId: request.user.id,
      title: `Leave ${status.toLowerCase()}`,
      message: remarks || reason || `Your leave request has been ${status.toLowerCase()}.`,
    },
  });

  try {
    const recipient = request.user.email;
    if (recipient) {
      const actorName = actor?.name || session.user.name || (actor?.email ?? "A manager");
      const actionText = action === "APPROVE" ? "approved" : action === "REJECT" ? "rejected" : "updated";
      await sendEmail({
        to: recipient,
        subject: `Your leave request was ${actionText}`,
        text: `${actorName} ${actionText} your ${request.leaveType} leave request (${request.totalDays} day(s)).${remarks ? ` Notes: ${remarks}` : ""}`,
      });
    }
  } catch (e) {
    /* best-effort */
  }

  // If a manager (not HR) approved/forwarded the request, notify HR admins
  try {
    if (action === "APPROVE" && !isHr && isAssignedManager) {
      const hrAdmins = await prisma.user.findMany({ where: { role: "HR_ADMIN", isActive: true } });
      if (hrAdmins.length > 0) {
        // Create in-app notifications for HR admins
        await Promise.all(
          hrAdmins.map((h) =>
            prisma.notification.create({
              data: {
                userId: h.id,
                title: `Leave request forwarded by ${actor?.name || session.user.name}`,
                message: `${request.user.name} has a manager-approved ${request.leaveType} leave request (${request.totalDays} day(s)). Review: ${process.env.APP_URL || "http://localhost:3000"}/hr-admin/leave-requests`,
                link: "/hr-admin/leave-requests",
              },
            })
          )
        );

        const emails = hrAdmins.map((h) => h.email).filter(Boolean) as string[];
        if (emails.length > 0) {
          await sendEmail({
            to: emails,
            subject: `Manager forwarded leave request: ${request.user.name}`,
            text: `${actor?.name || session.user.name} has forwarded a manager-approved ${request.leaveType} leave request for ${request.user.name} (${request.totalDays} day(s)). Review: ${process.env.APP_URL || "http://localhost:3000"}/hr-admin/leave-requests`,
          });
        }
      }
    }
  } catch (e) {
    // best-effort
  }

  // Revalidate pertinent pages so UI reflects decision immediately
  try {
    revalidatePath(`/manager/approvals`);
    revalidatePath(`/manager/dashboard`);
    revalidatePath(`/manager/notifications`);
    revalidatePath(`/staff/leave`);
    revalidatePath(`/staff/leave/history`);
  } catch {}

  return NextResponse.json({ success: true, status: updated.status });
}
