import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";
import ManagerSubmitToHRForm from "@/components/manager/manager-submit-to-hr-form";
import { ManagerReportsCardList } from "@/components/manager/manager-reports-card-list";

export const metadata = {
  title: "Submit Report | Manager | Skylark LMS",
};

export default async function SubmitToHRPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const manager = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!manager) return null;

  // Show only draft reports here; submitted reports are managed by Super Admin
  const reports = await prisma.reportSubmission.findMany({
    where: { userId: manager.id, status: "DRAFT" },
    orderBy: { createdAt: "desc" },
  });

  const serializedReports = reports.map((report) => ({
    id: report.id,
    title: report.title,
    reportType: report.reportType,
    status: report.status,
    createdAt: report.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Submit Report"
        description="Create a Daily, Weekly, or Monthly report and submit it to Super Admin with one tap."
      />

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <div className="rounded-3xl border border-slate-200/10 bg-white p-8 shadow-sm shadow-slate-900/5">
          <h2 className="text-xl font-semibold text-slate-950">New report</h2>
          <p className="mt-2 text-sm text-slate-600">Use a simple report layout with clear sections and a direct Submit action.</p>
          <div className="mt-6">
            <ManagerSubmitToHRForm />
          </div>
        </div>

        <div className="space-y-5">
          <div className="rounded-3xl border border-slate-200/10 bg-slate-50 p-6 shadow-sm shadow-slate-900/5">
            <h3 className="text-lg font-semibold text-slate-950">Drafts</h3>
              <p className="mt-2 text-sm text-slate-600">Review and submit your draft reports. Submitted reports are routed to Super Admin.</p>
          </div>
          <ManagerReportsCardList reports={serializedReports} />
        </div>
      </div>
    </div>
  );
}
