"use server";

import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { requireHrAdmin } from "@/lib/session";
import { revalidatePath } from "next/cache";
import { createAuditLog } from "@/lib/audit";

export async function deletePendingLeaveRequest(requestId: string) {
  const session = await requireHrAdmin();
  if (!requestId) throw new Error("Missing request id");

  const request = await prisma.leaveRequest.findUnique({ where: { id: requestId } });
  if (!request) throw new Error("Leave request not found");
  if (request.status !== "PENDING") throw new Error("Only pending requests can be deleted by HR");

  await prisma.leaveRequest.delete({ where: { id: requestId } });

  try {
    revalidatePath(`/hr-admin/leave-history`);
    revalidatePath(`/hr-admin/leave`);
    revalidatePath(`/manager/approvals`);
  } catch (e) {
    // best-effort
  }

  return { success: true };
}

export async function deleteAllPendingLeaveRequests() {
  const session = await requireHrAdmin();
  const result = await prisma.leaveRequest.deleteMany({ where: { status: "PENDING" } });
  await createAuditLog({
    actorId: session.user.id,
    action: "DELETE",
    entityType: "LEAVE_REQUEST",
    entityId: undefined,
    details: `${result.count} pending leave requests deleted by HR`,
  });
  try {
    revalidatePath(`/hr-admin/leave-history`);
    revalidatePath(`/hr-admin/leave`);
    revalidatePath(`/manager/approvals`);
  } catch (e) {}
  return { success: true, deletedCount: result.count };
}

