import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";

export const metadata = {
  title: "Manager Performance Summary | Skylark LMS",
};

export default async function ManagerPerformancePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const manager = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { headedDepartment: true },
  });

  const teamMembers = manager?.headedDepartment
    ? await prisma.user.findMany({
        where: { departmentId: manager.headedDepartment.id, id: { not: manager.id }, isActive: true },
        include: { leaveRequests: true },
      })
    : [];

  return (
    <div className="space-y-8">
      <div className="surface-card p-8">
        <p className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Performance summary</p>
        <h1 className="mt-3 text-3xl font-semibold text-foreground">Team performance and availability</h1>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">See leave volume and team engagement metrics for your department.</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="surface-panel p-6">
          <p className="text-sm uppercase tracking-[0.35em] text-secondary-foreground">Team size</p>
          <p className="mt-4 text-3xl font-semibold text-foreground">{teamMembers.length}</p>
        </div>
        <div className="surface-panel p-6">
          <p className="text-sm uppercase tracking-[0.35em] text-secondary-foreground">Average leave requests</p>
          <p className="mt-4 text-3xl font-semibold text-foreground">{teamMembers.length ? Math.round(teamMembers.reduce((sum, member) => sum + member.leaveRequests.length, 0) / teamMembers.length) : 0}</p>
        </div>
        <div className="surface-panel p-6">
          <p className="text-sm uppercase tracking-[0.35em] text-secondary-foreground">Active contributors</p>
          <p className="mt-4 text-3xl font-semibold text-foreground">{teamMembers.filter((member) => member.leaveRequests.length > 0).length}</p>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="px-6 py-5 border-b border-border/80 bg-secondary">
          <h2 className="text-sm font-semibold text-secondary-foreground">Performance by team member</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm text-foreground">
            <thead className="bg-secondary text-secondary-foreground">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Leave requests</th>
                <th className="px-4 py-3">Approved</th>
                <th className="px-4 py-3">Pending</th>
              </tr>
            </thead>
            <tbody>
              {teamMembers.map((member) => {
                const approved = member.leaveRequests.filter((request) => request.status === "APPROVED").length;
                const pending = member.leaveRequests.filter((request) => request.status === "PENDING").length;
                return (
                  <tr key={member.id} className="border-t border-border last:border-b">
                    <td className="px-4 py-4 font-medium text-foreground">{member.name}</td>
                    <td className="px-4 py-4">{member.leaveRequests.length}</td>
                    <td className="px-4 py-4">{approved}</td>
                    <td className="px-4 py-4">{pending}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
