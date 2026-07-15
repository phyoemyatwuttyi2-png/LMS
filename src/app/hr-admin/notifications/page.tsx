import dynamic from 'next/dynamic';
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrUser } from "@/lib/session";
import { PageHeader } from "@/components/super-admin/page-header";

const NotificationsListClient = dynamic(
  () => import('@/components/staff/notifications-list-client').then((m) => m.NotificationsListClient),
  { ssr: false }
);

export const metadata = {
  title: "Notifications | HR Admin",
};

export default async function HrAdminNotificationsPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Stay on top of HR alerts and system updates in one central notification stream."
      />

      <div className="bg-white shadow rounded p-6">
        <NotificationsListClient detailPathBase="/hr-admin/notifications" />
      </div>
    </div>
  );
}
