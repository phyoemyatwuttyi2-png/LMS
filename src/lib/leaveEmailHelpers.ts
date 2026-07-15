import { prisma } from "@/lib/prisma";
import { getDepartmentHeadIdForUser } from "@/lib/departmentHelpers";
import { getLeaveTypeDisplayName } from "@/lib/leaveEntitlements";

export type LeaveEmailRecipient = {
  id: string;
  email: string;
  name: string | null;
  role: string | null;
};

export async function getLeaveSubmitEmailRecipients(options: {
  userId: string;
  role: string;
  departmentId?: string | null;
  departmentName?: string | null;
}) {
  const recipients: LeaveEmailRecipient[] = [];
  const normalizedRole = options.role?.trim() ?? "";

  if (normalizedRole === "EMPLOYEE") {
    const managerId = await getDepartmentHeadIdForUser({
      userId: options.userId,
      departmentId: options.departmentId ?? null,
      departmentName: options.departmentName ?? null,
    });
    if (!managerId) return recipients;

    const manager = await prisma.user.findUnique({
      where: { id: managerId },
      select: { id: true, email: true, name: true, role: true },
    });
    if (manager?.email) {
      recipients.push(manager as LeaveEmailRecipient);
    }
    return recipients;
  }

  if (normalizedRole === "HR_ADMIN") {
    const hrHead = await prisma.user.findFirst({
      where: {
        isActive: true,
        OR: [
          { role: "HR_HOD" },
          { position: { contains: "hr hod" } },
          { position: { contains: "hr head" } },
        ],
      },
      select: { id: true, email: true, name: true, role: true },
      orderBy: { createdAt: "asc" },
    });
    if (hrHead?.email) {
      recipients.push(hrHead as LeaveEmailRecipient);
    }
    return recipients;
  }

  // For HR and manager-level submitters, notify Super Admin only
  if (normalizedRole === "HR_HOD" || normalizedRole === "HR_ADMIN" || normalizedRole === "MANAGER") {
    const superAdmins = await prisma.user.findMany({
      where: { role: "SUPER_ADMIN", isActive: true },
      select: { id: true, email: true, name: true, role: true },
      orderBy: { createdAt: "asc" },
    });
    return superAdmins.filter((admin) => Boolean(admin?.email)) as LeaveEmailRecipient[];
  }

  // Default: if user is a STAFF-level role (EMPLOYEE/STAFF) also notify HR HOD and HR staff
  if (normalizedRole === "EMPLOYEE" || normalizedRole === "STAFF") {
    const hrHead = await prisma.user.findFirst({
      where: {
        isActive: true,
        OR: [
          { role: "HR_HOD" },
          { position: { contains: "hr hod" } },
          { position: { contains: "hr head" } },
        ],
      },
      select: { id: true, email: true, name: true, role: true },
      orderBy: { createdAt: "asc" },
    });
    if (hrHead?.email) recipients.push(hrHead as LeaveEmailRecipient);
    const hrStaff = await prisma.user.findMany({
      where: { isActive: true, OR: [{ role: "HR_ADMIN" }, { role: "HR_HOD" }, { position: { contains: "hr" } }] },
      select: { id: true, email: true, name: true, role: true },
      orderBy: { createdAt: "asc" },
    });
    for (const s of hrStaff) {
      if (s.email && !recipients.find((r) => r.email === s.email)) recipients.push(s as LeaveEmailRecipient);
    }
    return recipients;
  }

  return recipients;
}

export function getLeaveSubmitEmailDestinationLabel(role: string) {
  if (role === "EMPLOYEE") return "Assigned manager";
  if (role === "HR_ADMIN") return "Head of HR";
  if (role === "HR_HOD" || role === "MANAGER") return "Super Admin";
  return "Recipient";
}

export function buildLeaveSubmitEmailText(options: {
  submitterName: string;
  submitterRole: string;
  leaveType: string;
  totalDays: number;
  startDate: Date;
  endDate: Date;
  reason?: string | null;
  extraMessage?: string | null;
  reviewLink: string;
}) {
  const display = getLeaveTypeDisplayName(options.leaveType);
  const lines = [
    `${options.submitterName} submitted a ${display} leave request (${options.totalDays} day(s)) from ${options.startDate.toDateString()} to ${options.endDate.toDateString()}.`,
  ];
  if (options.reason) {
    lines.push(`Reason: ${options.reason}`);
  }
  if (options.extraMessage) {
    lines.push(`Message: ${options.extraMessage}`);
  }
  lines.push(`Review: ${options.reviewLink}`);
  return lines.join("\n\n");
}
