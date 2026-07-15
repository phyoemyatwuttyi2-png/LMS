import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";

export const metadata = {
  title: "Staff Attendance | Skylark LMS",
};

export default async function StaffAttendancePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "EMPLOYEE") return null;

  const leaveRequests = await prisma.leaveRequest.findMany({
    where: { userId: session.user.id },
    orderBy: { startDate: "desc" },
    take: 8,
  });

  const leaveBalances = await prisma.leaveBalance.findMany({ where: { userId: session.user.id } });

  return (
    <div className="space-y-8">
      <div className="rounded-3xl border border-slate-200/10 bg-white p-8 shadow-sm shadow-slate-900/5">
        <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Attendance records</p>
        <h1 className="mt-3 text-3xl font-semibold text-slate-950">Your attendance and availability</h1>
        <p className="mt-2 text-sm leading-7 text-slate-600">Track your recent attendance, approved leave days, and time away from the office.</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="rounded-3xl border border-slate-200/10 bg-slate-50 p-6 shadow-sm shadow-slate-900/5">
          <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Recent requests</p>
          <p className="mt-4 text-3xl font-semibold text-slate-950">{leaveRequests.length}</p>
        </div>
        <div className="rounded-3xl border border-slate-200/10 bg-white p-6 shadow-sm shadow-slate-900/5">
          <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Available Leave Balances</p>
          <div className="mt-4 space-y-2">
            {leaveBalances.length === 0 ? (
              <p className="text-sm text-slate-500">No leave balances found.</p>
            ) : (
              leaveBalances.map((b) => (
                <div key={b.id} className="flex justify-between items-center">
                  <div className="text-sm text-slate-600 font-medium">{b.leaveType}</div>
                  <div className="text-lg font-semibold text-slate-900">{b.remainingDays}</div>
                </div>
              ))
            )}
          </div>
        </div>
        <div className="rounded-3xl border border-slate-200/10 bg-slate-50 p-6 shadow-sm shadow-slate-900/5">
          <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Upcoming days off</p>
          <p className="mt-4 text-3xl font-semibold text-slate-950">{leaveRequests.filter((request) => new Date(request.startDate) >= new Date()).length}</p>
        </div>
        <div className="rounded-3xl border border-slate-200/10 bg-slate-50 p-6 shadow-sm shadow-slate-900/5">
          <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Tracked weeks</p>
          <p className="mt-4 text-3xl font-semibold text-slate-950">8</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200/10 bg-white shadow-sm shadow-slate-900/5">
        <div className="px-6 py-5 border-b border-slate-200/80 bg-slate-50">
          <h2 className="text-sm font-semibold text-slate-900">Attendance timeline</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Leave type</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Days</th>
              </tr>
            </thead>
            <tbody>
              {leaveRequests.map((request) => (
                <tr key={request.id} className="border-t border-slate-200/80 last:border-b">
                  <td className="px-4 py-4">{formatDate(request.startDate)} — {formatDate(request.endDate)}</td>
                  <td className="px-4 py-4">{request.leaveType}</td>
                  <td className="px-4 py-4">{request.status}</td>
                  <td className="px-4 py-4">{request.totalDays}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
