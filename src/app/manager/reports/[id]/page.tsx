import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { PageHeader } from "@/components/super-admin/page-header";

export const metadata = { title: "Report | Manager" };

export default async function ReportPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const reportRaw = await prisma.reportSubmission.findUnique({ where: { id: params.id }, include: { user: true } });
  if (!reportRaw) return <div>Report not found</div>;
  const report: any = reportRaw;

  return (
    <div className="space-y-8">
      <PageHeader title={report.title} description={`Status: ${report.status}`} />

      <div className="surface-card p-6">
        <p className="text-sm text-muted-foreground">Type: {report.reportType}</p>
        <p className="mt-2">{report.description}</p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <h4 className="font-semibold">Work completed</h4>
            <p className="text-sm">{report.workCompleted}</p>
          </div>
          <div>
            <h4 className="font-semibold">Team performance summary</h4>
            <p className="text-sm">{report.teamPerformanceSummary}</p>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <Link href="/manager/reports" className="text-sm text-muted-foreground">Back</Link>
          {report.status === "DRAFT" && (
            <Link href={`/manager/reports/${report.id}/edit`} className="text-sm font-medium text-primary">Edit</Link>
          )}
        </div>
      </div>
    </div>
  );
}
