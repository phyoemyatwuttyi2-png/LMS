import dynamic from "next/dynamic";

const Widget = dynamic(() => import("@/components/super-admin/manager-overtime-approvals"), { ssr: false });

export const metadata = { title: "Manager Overtime | Super Admin" };

export default function Page() {
  return (
    <div className="space-y-6">
      <Widget />
    </div>
  );
}
