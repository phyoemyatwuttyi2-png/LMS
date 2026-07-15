import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";
import ManagerReportForm from "@/components/manager/manager-report-form";
import { updateManagerReport } from "@/app/actions/manager/reports";

export const metadata = { title: "Edit Report | Manager" };

export default async function EditReportPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const report = await prisma.reportSubmission.findUnique({ where: { id: params.id } });
  if (!report) return <div>Report not found</div>;

  return (
    <div className="space-y-8">
      <PageHeader title="Edit Report" description="Update and submit your report. Submissions go to Super Admin for review." />
      <div className="surface-card p-6">
        <ManagerReportForm actionPath={(formData: FormData) => updateManagerReport(params.id, formData)} initialData={report} />
      </div>
    </div>
  );
}
