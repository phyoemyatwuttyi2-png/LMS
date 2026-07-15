import { getHrAdmins } from "@/app/actions/superAdmin/hrAdmins";
import { HrAdminsManager } from "@/components/super-admin/hr-admins-manager";

export const metadata = { title: "HR Admins | Super Admin" };

export default async function HrAdminsPage() {
  const hrAdmins = await getHrAdmins();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">HR Admin Management</h1>
        <p className="text-muted-foreground">
          Create accounts, manage permissions, reset passwords, and view activity logs.
        </p>
      </div>
      <HrAdminsManager hrAdmins={hrAdmins} />
    </div>
  );
}
