import dynamic from "next/dynamic";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrUser } from "@/lib/session";
import { PageHeader } from "@/components/super-admin/page-header";

const TaskAssignNotificationsClient = dynamic(
  () => import("@/components/hr-admin/task-assign-notifications-client").then((m) => m.TaskAssignNotificationsClient),
  { ssr: false },
);

export const metadata = {
  title: "Task Assign | HR Admin",
};

export default async function HrAdminTaskAssignPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Task Assign"
        description="Review HR task assignment notifications and updates, including assigned, overdue, completed, extension requested, and approval alerts."
      />
      <div className="bg-white shadow rounded p-6">
        <TaskAssignNotificationsClient detailPathBase="/hr-admin/task-assign" />
      </div>
    </div>
  );
}
