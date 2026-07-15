import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { SuperAdminSidebar } from "@/components/super-admin/sidebar";
import { NotificationButton } from "@/components/notification-button";
import ProfileMenu from "@/components/profile-menu";

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const session = (await getServerSession(authOptions as any)) as any;

  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 lg:pl-[260px]">
      <SuperAdminSidebar />
      <main className="min-h-screen p-4 pt-16 lg:p-8 lg:pt-8">
        <div className="mb-6 flex justify-end gap-3 items-center">
          <NotificationButton href="/super-admin/notifications" />
          <ProfileMenu userName={session.user.name} roleLabel="Super Admin" />
        </div>
        {children}
      </main>
    </div>
  );
}
