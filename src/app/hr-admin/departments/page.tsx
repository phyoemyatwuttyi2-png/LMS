import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export const metadata = {
  title: "HR Department Management | Skylark LMS",
};

export default async function HrAdminDepartmentsPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) return null;

  const departments = await prisma.department.findMany({
    include: { head: true, staff: true },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-8">
      <div className="rounded-3xl border border-slate-200/10 bg-white p-8 shadow-sm shadow-slate-900/5">
        <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Department management</p>
        <h1 className="mt-3 text-3xl font-semibold text-slate-950">Organize teams and leaders</h1>
        <p className="mt-2 text-sm leading-7 text-slate-600">Maintain department structure, view assigned leaders, and assess team size across the organization.</p>
      </div>

      <div className="overflow-hidden rounded-3xl border border-slate-200/10 bg-white shadow-sm shadow-slate-900/5">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Head</th>
                <th className="px-4 py-3">Team size</th>
              </tr>
            </thead>
            <tbody>
              {departments.map((department) => (
                <tr key={department.id} className="border-t border-slate-200/80 last:border-b">
                  <td className="px-4 py-4 font-medium text-slate-900">{department.name}</td>
                  <td className="px-4 py-4">{department.code}</td>
                  <td className="px-4 py-4">{department.head?.name ?? "Unassigned"}</td>
                  <td className="px-4 py-4">{department.staff.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
