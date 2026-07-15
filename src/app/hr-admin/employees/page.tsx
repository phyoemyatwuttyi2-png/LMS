import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { EmployeesManager } from "@/components/hr-admin/employees-manager";

export const metadata = {
  title: "HR Employee Management | Skylark LMS",
};

export default async function HrAdminEmployeesPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) return null;

    const [employees, departments] = await Promise.all([
    prisma.user.findMany({
      where: {
        role: { in: ["EMPLOYEE", "MANAGER"] },
        status: { not: "TERMINATED" },
      },
      include: {
        department: true,
        leaveBalances: true,
        resignationRequests: {
          where: {
            status: { not: "REJECTED" },
          },
          select: { id: true },
        },
      },
      orderBy: { name: "asc" },
    }),
    prisma.department.findMany({
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-8">
      <div className="surface-card p-8">
        <div>
          <p className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Employee Management</p>
          <h1 className="mt-3 text-3xl font-semibold text-foreground">People and Department Oversight</h1>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">
            Create, view, update, and remove employee profiles. Manage their roles, positions, and department assignments.
          </p>
        </div>
      </div>

      <EmployeesManager employees={employees} departments={departments} currentUserId={session.user.id} />
    </div>
  );
}
