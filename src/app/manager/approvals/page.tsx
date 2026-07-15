import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { LeaveRequestActions } from "@/components/role-pages/leave-request-actions";

export const metadata = {
  title: "Manager Approvals | Skylark LMS",
};

export default async function ManagerApprovalsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const manager = await prisma.user.findUnique({ where: { id: session.user.id }, include: { headedDepartment: true } });
  if (!manager) return null;

  // Prefer the department the manager heads, otherwise fall back to their assigned department.
  const deptId = manager.headedDepartment?.id ?? manager.departmentId ?? null;
  const deptName = manager.departmentName ?? manager.headedDepartment?.name ?? null;

  const deptFilters: any[] = [];
  if (deptId) deptFilters.push({ user: { departmentId: deptId } });
  if (deptName) deptFilters.push({ user: { departmentName: deptName } });

  // Include pending and approved requests so staff info remains visible
  // in the approvals table after a manager approves a request.
  const leaveRequestFilter: any = {
    status: { in: ["PENDING", "APPROVED"] },
    AND: [
      {
        OR: [
          { managerNotes: null },
          { managerNotes: { not: { contains: "createdByManager:true" } } as any },
        ],
      },
      {
        OR: [
          ...deptFilters,
          { managerId: manager.id },
        ],
      },
    ],
  };

  const initialRequests = await prisma.leaveRequest.findMany({
    where: leaveRequestFilter,
    include: { user: true },
    orderBy: { createdAt: "desc" },
  });

  // Exclude leave requests that were created by a manager (marked with managerNotes)
  const filtered = initialRequests.filter((r) => {
    if (!r) return false;
    if (typeof r.managerNotes === "string" && r.managerNotes.includes("createdByManager:true")) return false;
    // Exclude any records for Alex Lee so they don't appear on manager approvals
    if (r.user && (r.user.name === "Alex Lee" || r.user.email === "alex@skylark.com")) return false;
    return true;
  });

  const totalRequests = filtered.length;
  const approvedRequests = filtered.filter((request) => request.status === "APPROVED").length;
  const pendingRequestsCount = filtered.filter((request) => request.status === "PENDING").length;
  const rejectedRequests = filtered.filter((request) => request.status === "REJECTED").length;

  const requests = filtered.map((r) => ({
    id: r.id,
    leaveType: r.leaveType,
    startDate: r.startDate.toISOString(),
    endDate: r.endDate.toISOString(),
    totalDays: r.totalDays,
    reason: r.reason,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
    medicalDocument: r.medicalDocument ?? null,
    user: { name: r.user.name, email: r.user.email },
  }));

  const pendingRequests = requests.filter((request) => request.status === "PENDING");

  return (
    <div className="space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-slate-200/10 bg-white p-8 shadow-sm shadow-slate-900/5">
        <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Leave approvals</p>
        <h1 className="mt-3 text-3xl font-semibold text-slate-950">Review leave requests</h1>
        <p className="mt-2 text-sm leading-7 text-slate-600">Review leave requests from your team and confirm the final decision for each request.</p>
      </div>

      <LeaveRequestActions initialRequests={requests} />

      <div className="rounded-3xl border border-slate-200/10 bg-white p-8 shadow-sm shadow-slate-900/5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Approval summary</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-950">Request status overview</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">A dynamic view of all department leave requests by status.</p>
          </div>
          <div className="rounded-full bg-slate-100 px-4 py-2 text-sm font-medium text-slate-600">Updated from current request data</div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5 text-center">
            <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Approved</p>
            <p className="mt-4 text-3xl font-semibold text-emerald-600">{approvedRequests}</p>
            <p className="mt-2 text-sm text-slate-600">Total approved requests</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-emerald-100">
              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${totalRequests ? (approvedRequests / totalRequests) * 100 : 0}%` }} />
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5 text-center">
            <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Pending</p>
            <p className="mt-4 text-3xl font-semibold text-amber-600">{pendingRequestsCount}</p>
            <p className="mt-2 text-sm text-slate-600">Total pending requests</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-amber-100">
              <div className="h-full rounded-full bg-amber-500" style={{ width: `${totalRequests ? (pendingRequestsCount / totalRequests) * 100 : 0}%` }} />
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5 text-center">
            <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Rejected</p>
            <p className="mt-4 text-3xl font-semibold text-rose-600">{rejectedRequests}</p>
            <p className="mt-2 text-sm text-slate-600">Total rejected requests</p>
            <div className="mt-4 h-2 overflow-hidden rounded-full bg-rose-100">
              <div className="h-full rounded-full bg-rose-500" style={{ width: `${totalRequests ? (rejectedRequests / totalRequests) * 100 : 0}%` }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
