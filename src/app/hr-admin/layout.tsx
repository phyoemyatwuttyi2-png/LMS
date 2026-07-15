import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrUser, isHrHeadOfDepartment } from "@/lib/session";
import { RoleShell } from "@/components/role-shell";

export const dynamic = 'force-dynamic';

export default async function HrAdminLayout({ children }: { children: React.ReactNode }) {
  let session: any = null;
  try {
    session = (await getServerSession(authOptions as any)) as any;
  } catch (err) {
    // log and render helpful error to avoid generic Internal Server Error
    // eslint-disable-next-line no-console
    console.error('Error getting session in HR layout', (err as any)?.stack ?? err);
    return (
      <div className="min-h-screen p-6">
        <div className="max-w-3xl mx-auto">
          <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <strong>Server error:</strong>
            <div>{String((err as any)?.message ?? err)}</div>
          </div>
        </div>
      </div>
    );
  }

  if (!session?.user || !isHrUser(session)) {
    redirect("/login");
  }

  const isHod = await isHrHeadOfDepartment(session);

  const baseNavItems = [
    { href: "/hr-admin/dashboard", label: "Dashboard" },
    { href: "/hr-admin/attendance", label: "Attendance" },
    { href: "/hr-admin/employees", label: "Employees" },
    { href: "/hr-admin/blacklist", label: "Blacklist" },
    { href: "/hr-admin/resignations", label: "Resignations" },
    { href: "/hr-admin/task-assign", label: "Task Assign" },
    { href: "/hr-admin/salary", label: "Salary" },
    { href: "/hr-admin/reports", label: "Reports" },
    { href: "/hr-admin/overtime", label: "Overtime" },
    { href: "/hr-admin/leave", label: "Leave" },
  ];

  const navItems = isHod
    ? [
        { href: "/hr-admin/hod-dashboard", label: "HOD Dashboard" },
        { href: "/hr-admin/approvals", label: "Approvals" },
        ...baseNavItems.slice(1),
      ]
    : baseNavItems;

  return (
    <RoleShell
      userName={session.user.name}
      roleLabel="HR Admin"
      navItems={navItems}
      notificationHref="/hr-admin/notifications"
    >
      {children}
    </RoleShell>
  );
}
