import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/session";
import { EmployeeAccountsManager } from "@/components/super-admin/employee-accounts-manager";

export const metadata = {
  title: "Employee Profiles | Skylark LMS",
};

export default async function SuperAdminEmployeesPage() {
  await requireSuperAdmin();

  const employees = await prisma.user.findMany({
    where: { role: { in: ["EMPLOYEE", "MANAGER", "HR_ADMIN", "HR_HOD"] } },
    orderBy: { createdAt: "desc" },
    include: { department: true },
  });

  return <EmployeeAccountsManager employees={employees} />;
}
