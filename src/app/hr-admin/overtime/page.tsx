import dynamic from "next/dynamic";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth-options";
import { isHrUser, isHrHeadOfDepartment } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";

const HrOvertimeRequestForm = dynamic(
  () => import("@/components/hr-admin/HrOvertimeRequestForm").then((mod) => mod.HrOvertimeRequestForm),
  { ssr: false }
);

const HrOvertimeApprovals = dynamic(
  () => import("@/components/hr-admin/HrOvertimeApprovals").then((mod) => mod.HrOvertimeApprovals),
  { ssr: false }
);

const HrOvertimeTable = dynamic(
  () => import("@/components/hr-admin/HrOvertimeTable").then((mod) => mod.default),
  { ssr: false }
);

export const metadata = {
  title: "HR Overtime | Skylark LMS",
};

export default async function HrAdminOvertimePage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) {
    redirect("/login");
  }

  const isHod = await isHrHeadOfDepartment(session);
  const targetApproverLabel = isHod ? "Super Admin" : "HR HOD";

  // Find HR users so staff requests routed to HR are visible to all HR users
  const hrUsers = await prisma.user.findMany({
    where: {
      isActive: true,
      OR: [
        { role: "HR_HOD" },
        { position: { contains: "hr hod" } },
        { position: { contains: "hr head" } },
      ],
    },
    select: { id: true },
  });
  const hrIds = hrUsers.map((u) => u.id);

  const overtimeRequests = await prisma.overtimeSchedule.findMany({
    where: {
      status: "REQUESTED",
      managerId: hrIds.length ? { in: hrIds } : session.user.id,
    },
    include: { user: true },
    orderBy: { createdAt: "desc" },
  });

  const approvalRequests = Array.from(
    new Map(
      overtimeRequests.map((request) => {
        const overtimeRequest = request as any;
        return [
          request.id,
          {
            id: request.id,
            user: { id: request.user.id, name: request.user.name, email: request.user.email },
            startDateTime: request.startDateTime.toISOString(),
            endDateTime: request.endDateTime.toISOString(),
            totalHours: request.totalHours,
            projectTitle: overtimeRequest.projectTitle ?? null,
            status: request.status,
            reason: overtimeRequest.reason ?? null,
            rejectionReason: overtimeRequest.rejectionReason ?? null,
          },
        ];
      })
    ).values()
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="HR Overtime"
        description="Submit overtime requests and review staff overtime requests routed to your HR department."
      />

      <div className="space-y-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6">
            <h2 className="text-2xl font-semibold text-slate-900">Submit HR overtime request</h2>
            <p className="mt-2 text-sm text-slate-600">
              Use this page to submit overtime requests for HR staff that should be routed to {targetApproverLabel}.
            </p>
          </div>
          {/* @ts-ignore */}
          <HrOvertimeRequestForm targetApproverLabel={targetApproverLabel} />
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          {/* @ts-ignore */}
          <HrOvertimeApprovals initialRequests={approvalRequests} canReview />
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          {/* @ts-ignore */}
          <HrOvertimeTable />
        </div>
      </div>
    </div>
  );
}
