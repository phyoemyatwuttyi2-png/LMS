import { getLeavePolicies } from "@/app/actions/superAdmin/leavePolicies";
import { LeavePoliciesManager } from "@/components/super-admin/leave-policies-manager";

export const metadata = { title: "Leave Policies | Super Admin" };

export default async function LeavePoliciesPage() {
  const policies = await getLeavePolicies();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Leave Policy Management</h1>
        <p className="text-muted-foreground">
          Configure leave types, annual limits, approval workflows, and carry-forward rules.
        </p>
      </div>
      <LeavePoliciesManager policies={policies} />
    </div>
  );
}
