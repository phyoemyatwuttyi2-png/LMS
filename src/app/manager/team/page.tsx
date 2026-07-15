import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import TeamMembersManager from "@/components/manager/team-members-manager";

export const metadata = {
  title: "Manager Team | Skylark LMS",
};

export default async function ManagerTeamPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const manager = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { headedDepartment: true },
  });

  const managerDepartmentId = manager?.headedDepartment?.id ?? manager?.departmentId;
  const managerDepartmentName = manager?.headedDepartment?.name ?? manager?.departmentName;
  const managerId = manager?.id;

  const team = managerDepartmentId
    ? await prisma.user.findMany({
        where: { departmentId: managerDepartmentId, id: managerId ? { not: managerId } : undefined, isActive: true },
        select: {
          id: true,
          name: true,
          email: true,
          employeeId: true,
          phone: true,
          position: true,
          status: true,
          joinDate: true,
          departmentName: true,
          department: { select: { name: true } },
        },
        orderBy: { name: "asc" },
      })
    : managerDepartmentName
    ? await prisma.user.findMany({
        where: { departmentName: managerDepartmentName, id: managerId ? { not: managerId } : undefined, isActive: true },
        select: {
          id: true,
          name: true,
          email: true,
          employeeId: true,
          phone: true,
          position: true,
          status: true,
          joinDate: true,
          departmentName: true,
          department: { select: { name: true } },
        },
        orderBy: { name: "asc" },
      })
    : [];

  const members = team.map((member) => ({
    id: member.id,
    name: member.name,
    email: member.email,
    employeeId: member.employeeId,
    phone: member.phone,
    position: member.position,
    departmentName: member.department?.name ?? member.departmentName ?? null,
    status: member.status,
    joinDate: member.joinDate ? member.joinDate.toISOString() : null,
  }));

  return (
    <div className="space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      <TeamMembersManager members={members} />
    </div>
  );
}
