import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";
import ManagerSubmitToHRForm from "@/components/manager/manager-submit-to-hr-form";
import { ManagerReportsCardList } from "@/components/manager/manager-reports-card-list";

export const metadata = {
  title: "Manager Reports | Skylark LMS",
};

export default async function ManagerReportsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const manager = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!manager) return null;

  // Only show editable drafts to managers; submitted reports are handled by Super Admin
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
        title="Manager Reports"
        description="Create and submit Daily, Weekly, or Monthly reports. Submissions are routed to Super Admin for review."
      />

      <div className="space-y-8">
        <div className="rounded-3xl border border-slate-200/10 bg-white p-8 shadow-sm shadow-slate-900/5">
          <h2 className="text-xl font-semibold text-slate-950">Submit report</h2>
          <p className="mt-2 text-sm text-slate-600">Select the report type, add a title, write a short description, and attach any supporting files.</p>
          <div className="mt-6">
            <ManagerSubmitToHRForm />
          </div>
        </div>

        {/* Drafts section removed per request */}
      </div>
    </div>
  );
}

