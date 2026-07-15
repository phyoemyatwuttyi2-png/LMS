import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { RoleShell } from "@/components/role-shell";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== "EMPLOYEE") {
    redirect("/login");
  }

  const navItems = [
    { href: "/staff/dashboard", label: "Dashboard" },
    { href: "/staff/leave", label: "Leave" },
    { href: "/staff/overtime", label: "Overtime" },
    { href: "/staff/tasks", label: "Assigned Tasks" },
    { href: "/staff/reports", label: "Reports" },
  ];

  return (
    <RoleShell
      userName={session.user.name}
      roleLabel="Staff"
      navItems={navItems}
      notificationHref="/staff/notifications"
      overtimeHref="/staff/overtime"
    >
      {children}
    </RoleShell>
  );
}
