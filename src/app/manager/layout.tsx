import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { RoleShell } from "@/components/role-shell";
import { getManagerNavItems } from "@/app/manager/nav-items";

export default async function ManagerLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") {
    redirect("/login");
  }

  const navItems = getManagerNavItems();

  return (
    <RoleShell
      userName={session.user.name}
      roleLabel="Manager"
      navItems={navItems}
      notificationHref="/manager/notifications"
    >
      {children}
    </RoleShell>
  );
}
