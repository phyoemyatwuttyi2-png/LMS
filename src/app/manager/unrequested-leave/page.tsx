import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import UnrequestedLeaveForm from "@/components/manager/UnrequestedLeaveForm";

export const metadata = { title: "Emergency/Casual Leave | Manager" };

export default async function UnrequestedLeavePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const manager = await prisma.user.findUnique({ where: { id: session.user.id }, include: { headedDepartment: true, department: true } });

  const targetDepartmentId = manager?.headedDepartment?.id ?? manager?.departmentId ?? manager?.department?.id ?? null;
  const employees = targetDepartmentId
    ? await prisma.user.findMany({
        where: {
          departmentId: targetDepartmentId,
          id: { not: manager?.id ?? "" },
          isActive: true,
        },
        select: { id: true, name: true, employeeId: true },
      })
    : [];

  return (
    <div className="page-container">
      <Card>
        <CardContent>
          <p className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Emergency/Casual Leave</p>
          <h1 className="mt-3 text-3xl font-semibold text-foreground">Record emergency or casual absence</h1>
          <p className="mt-2 text-sm leading-7 text-muted-foreground">Create an emergency or casual leave record for a team member who was absent without prior request.</p>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <UnrequestedLeaveForm employees={employees} />
        </CardContent>
      </Card>
    </div>
  );
}
