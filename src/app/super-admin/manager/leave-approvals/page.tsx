import dynamic from "next/dynamic";

const Widget = dynamic(() => import("@/components/super-admin/manager-leave-approvals"), { ssr: false });

export const metadata = { title: "Manager Leave Approvals | Super Admin" };

export default function Page() {
  return (
    <div className="space-y-6">
      <Widget />
    </div>
  );
}
