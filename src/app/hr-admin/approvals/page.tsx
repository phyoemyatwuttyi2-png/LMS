import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { isHrUser, isHrHeadOfDepartment } from "@/lib/session";
import { PageHeader } from "@/components/super-admin/page-header";
import { Card, CardContent } from "@/components/ui/card";
import HodResignationTable from "@/components/hr-admin/HodResignationTable";
import { Building2, Users, FileText, Clock } from "lucide-react";

const LeaveRequestActions = dynamic(
  () => import("@/components/role-pages/leave-request-actions").then((mod) => mod.LeaveRequestActions),
  { ssr: false }
);

const HrOvertimeApprovals = dynamic(
  () => import("@/components/hr-admin/HrOvertimeApprovals").then((mod) => mod.HrOvertimeApprovals),
  { ssr: false }
);

const HrReportApprovals = dynamic(
  () => import("@/components/hr-admin/HrReportApprovals").then((mod) => mod.HrReportApprovals),
  { ssr: false }
);

export const metadata = {
  title: "HR Approvals | Skylark LMS",
};

export default async function HrApprovalsPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) {
    redirect("/login");
  }

  const isHod = await isHrHeadOfDepartment(session);
  if (!isHod) {
    redirect("/hr-admin/dashboard");
  }

  const [pendingResignations, hrAdmins, departmentsCount, activeStaffCount, pendingHrAdminLeaveRequestCount, pendingHrAdminLeaveRequests, pendingUnrequestedLeaveRequestCount, pendingUnrequestedLeaveRequests, hrOvertimeRequests, hrReportRequests] = await Promise.all([
    prisma.resignationRequest.findMany({
      where: {
        status: "PENDING_MANAGER",
        user: { role: "HR_ADMIN" },
      },
      include: { user: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.count({ where: { role: "HR_ADMIN", isActive: true } }),
    prisma.department.count(),
    prisma.user.count({ where: { role: "EMPLOYEE", isActive: true } }),
    prisma.leaveRequest.count({
      where: {
        status: "PENDING",
        user: { role: "HR_ADMIN" },
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        status: "PENDING",
        user: { role: "HR_ADMIN" },
      },
      include: { user: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.leaveRequest.count({
      where: {
        status: "PENDING",
        managerNotes: { contains: "unrequested:true" },
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        status: "PENDING",
        managerNotes: { contains: "unrequested:true" },
      },
      include: { user: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.overtimeSchedule.findMany({
      where: {
        status: "REQUESTED",
        user: { role: "HR_ADMIN" },
        managerId: session.user.id,
      },
      include: { user: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.reportSubmission.findMany({
      where: {
        status: "SUBMITTED",
        user: { role: "HR_ADMIN" },
        managerId: session.user.id,
      },
      include: { user: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const resignationData = pendingResignations.map((request) => ({
    id: request.id,
    user: request.user ? { id: request.user.id, name: request.user.name, email: request.user.email } : null,
    resignationDate: request.resignationDate.toISOString().slice(0, 10),
    reason: request.reason,
    status: request.status,
  }));

  const leaveRequestsForActions = [...pendingHrAdminLeaveRequests, ...pendingUnrequestedLeaveRequests]
    .sort((first, second) => first.createdAt.getTime() - second.createdAt.getTime())
    .map((request) => ({
      id: request.id,
      leaveType: request.leaveType,
      startDate: request.startDate.toISOString(),
      endDate: request.endDate.toISOString(),
      totalDays: request.totalDays,
      reason: request.reason,
      status: request.status,
      medicalDocument: request.medicalDocument ?? null,
      managerNotes: request.managerNotes ?? null,
      user: { name: request.user.name, email: request.user.email },
      reviewedAt: request.reviewedAt ? request.reviewedAt.toISOString() : null,
    }));

  const overtimeRequests = hrOvertimeRequests.map((request) => ({
    id: request.id,
    user: { id: request.user.id, name: request.user.name, email: request.user.email },
    startDateTime: request.startDateTime.toISOString(),
    endDateTime: request.endDateTime.toISOString(),
    totalHours: request.totalHours,
    status: request.status,
    reason: request.rejectionReason || null,
  }));

  const reportRequests = hrReportRequests.map((request) => ({
    id: request.id,
    title: request.title,
    reportType: request.reportType,
    reportingPeriodLabel: request.reportingPeriodLabel,
    departmentName: request.departmentName,
    teamName: request.teamName,
    createdAt: request.createdAt.toISOString(),
    status: request.status,
    filePath: request.filePath,
    user: {
      name: request.user.name,
      email: request.user.email,
      employeeId: request.user.employeeId,
      department: request.user.departmentName || null,
    },
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        title="HR Approvals"
        description="Review HR admin leave requests, HR overtime, and HR report submissions in one place."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent>
            <div className="flex items-center gap-4">
              <Users className="h-6 w-6 text-blue-600" />
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Active staff</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{activeStaffCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className="flex items-center gap-4">
              <FileText className="h-6 w-6 text-rose-600" />
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">HR admins</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{hrAdmins}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className="flex items-center gap-4">
              <Building2 className="h-6 w-6 text-green-600" />
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Departments</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{departmentsCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className="flex items-center gap-4">
              <Clock className="h-6 w-6 text-amber-600" />
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Pending HR resignations</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{resignationData.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className="flex items-center gap-4">
              <FileText className="h-6 w-6 text-violet-600" />
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Pending leave approvals</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{pendingHrAdminLeaveRequestCount + pendingUnrequestedLeaveRequestCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-[28px] border border-slate-200 shadow-sm shadow-slate-900/5 bg-white">
        <CardContent>
          <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Leave Approvals</h2>
              <p className="mt-1 text-sm text-slate-600">Review pending leave requests submitted by HR admins and manager emergency leave requests.</p>
            </div>
          </div>
          <LeaveRequestActions initialRequests={leaveRequestsForActions} />
        </CardContent>
      </Card>

      <div className="rounded-[28px] border border-slate-200 shadow-sm shadow-slate-900/5 bg-white">
        <div className="p-6">
          <h2 className="text-lg font-semibold text-slate-900">HR Overtime Approvals</h2>
          <p className="mt-1 text-sm text-slate-600">Review HR overtime requests that are routed to HR HOD.</p>
          {/* @ts-ignore */}
          <HrOvertimeApprovals initialRequests={overtimeRequests} />
        </div>
      </div>

      <div className="rounded-[28px] border border-slate-200 shadow-sm shadow-slate-900/5 bg-white">
        <div className="p-6">
          <h2 className="text-lg font-semibold text-slate-900">HR Report Approvals</h2>
          <p className="mt-1 text-sm text-slate-600">Review HR reports routed from HR admin staff.</p>
          {/* @ts-ignore */}
          <HrReportApprovals initialRequests={reportRequests} />
        </div>
      </div>

      <Card className="overflow-hidden rounded-[28px] border border-slate-200 shadow-sm shadow-slate-900/5 bg-white">
        <CardContent className="p-0">
          <div className="border-b border-slate-200 bg-slate-50 px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900">HR Admin Resignation Reviews</h2>
            <p className="mt-1 text-sm text-slate-600">Only HR HOD can approve or reject HR Admin resignation requests.</p>
          </div>
          <div className="p-6">
            <HodResignationTable resignations={resignationData} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
