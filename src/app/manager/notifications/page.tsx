import dynamic from 'next/dynamic';
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { PageHeader } from "@/components/super-admin/page-header";

const NotificationsListClient = dynamic(
  () => import('@/components/staff/notifications-list-client').then((m) => m.NotificationsListClient),
  { ssr: false }
);

export const metadata = {
  title: "Notifications | Manager",
};

export default async function ManagerNotificationsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="View your latest updates, approvals, and manager alerts in one convenient feed."
      />

      <div className="bg-white shadow rounded p-6">
        <NotificationsListClient detailPathBase="/manager/notifications" />
      </div>
    </div>
  );
}
