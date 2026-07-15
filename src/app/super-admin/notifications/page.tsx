import { getAllNotifications } from "@/app/actions/superAdmin/notifications";
import { NotificationsManager } from "@/components/super-admin/notifications-manager";

export const metadata = { title: "Notifications | Super Admin" };

export default async function NotificationsPage() {
  const notifications = await getAllNotifications();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Notification System</h1>
        <p className="text-muted-foreground">
          Broadcast leave updates and monitor notification delivery across the organization.
        </p>
      </div>
      <NotificationsManager notifications={notifications} />
    </div>
  );
}
