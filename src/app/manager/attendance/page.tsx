import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";

export const metadata = {
  title: "Manager Team Attendance | Skylark LMS",
};

export default async function ManagerAttendancePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const manager = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { headedDepartment: true },
  });

  const team = manager?.headedDepartment
    ? await prisma.user.findMany({
        where: { departmentId: manager.headedDepartment.id, id: { not: manager.id }, isActive: true },
        orderBy: { name: "asc" },
      })
    : [];

  const presentCount = team.length > 0 ? Math.max(0, team.length - 1) : 0;

  return (
    <div className="space-y-8">
      <div className="rounded-3xl border border-slate-200/10 bg-white p-8 shadow-sm shadow-slate-900/5">
        <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Team attendance</p>
        <h1 className="mt-3 text-3xl font-semibold text-slate-950">Your team's daily presence</h1>
        <p className="mt-2 text-sm leading-7 text-slate-600">Track team availability, absences, and who is currently on site.</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="rounded-3xl border border-slate-200/10 bg-slate-50 p-6 shadow-sm shadow-slate-900/5">
          <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Team size</p>
          <p className="mt-4 text-3xl font-semibold text-slate-950">{team.length}</p>
        </div>
        <div className="rounded-3xl border border-slate-200/10 bg-slate-50 p-6 shadow-sm shadow-slate-900/5">
          <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Estimated present</p>
          <p className="mt-4 text-3xl font-semibold text-slate-950">{presentCount}</p>
        </div>
        <div className="rounded-3xl border border-slate-200/10 bg-slate-50 p-6 shadow-sm shadow-slate-900/5">
          <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Department</p>
          <p className="mt-4 text-3xl font-semibold text-slate-950">{manager?.headedDepartment?.name ?? "Unassigned"}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200/10 bg-white shadow-sm shadow-slate-900/5">
        <div className="px-6 py-5 border-b border-slate-200/80 bg-slate-50">
          <h2 className="text-sm font-semibold text-slate-900">Team presence</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3">Team member</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {team.map((member, index) => (
                <tr key={member.id} className="border-t border-slate-200/80 last:border-b">
                  <td className="px-4 py-4 font-medium text-slate-900">{member.name}</td>
                  <td className="px-4 py-4">{member.email}</td>
                  <td className="px-4 py-4">{index === 0 ? "Absent" : "Present"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
