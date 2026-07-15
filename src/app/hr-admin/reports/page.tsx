import dynamic from "next/dynamic";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { redirect } from "next/navigation";
import { isHrUser, isHrHeadOfDepartment } from "@/lib/session";
import { PageHeader } from "@/components/super-admin/page-header";
import { createHrReport } from "@/app/actions/hr-admin/reports";

const HrReportForm = dynamic(
  () => import("@/components/hr-admin/HrReportForm").then((mod) => mod.HrReportForm),
  { ssr: false }
);

export const metadata = {
  title: "HR Reports | Skylark LMS",
};

export default async function HrAdminReportsPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) {
    redirect("/login");
  }

  const isHod = await isHrHeadOfDepartment(session);
  const targetApproverLabel = isHod ? "Super Admin" : "HR HOD";

  return (
    <div className="page-container space-y-8">
      {/* @ts-ignore */}
      <HrReportForm actionPath={createHrReport} targetApproverLabel={targetApproverLabel} />
    </div>
  );
}
