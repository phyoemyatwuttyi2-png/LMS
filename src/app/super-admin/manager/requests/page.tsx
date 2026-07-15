import ManagerInbox from "src/components/super-admin/manager-inbox";

export const metadata = { title: "Manager Approvals | Super Admin" };

export default function Page() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold mb-6">Manager Approvals</h1>
      <ManagerInbox />
    </div>
  );
}
