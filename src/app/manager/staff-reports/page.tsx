import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { StaffReportsView } from "@/components/manager/staff-reports-view";
import { PageHeader } from "@/components/super-admin/page-header";

export const metadata = {
  title: "Staff Reports | Manager | Skylark LMS",
};

export default async function StaffReportsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const manager = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { headedDepartment: true, department: true },
  });
  if (!manager) return null;

  const managerDepartmentId = manager.headedDepartment?.id ?? manager.departmentId;

  // Show staff-submitted reports from the manager's department; exclude manager-originated submissions
  if (!managerDepartmentId) return null;

  const reports = await prisma.reportSubmission.findMany({
    where: { user: { departmentId: managerDepartmentId } },
    include: { user: true, manager: true },
    orderBy: { createdAt: "desc" },
  });

  const serializedReports = reports.map((report) => ({
    id: report.id,
    title: report.title,
    description: report.description ?? null,
    reportType: report.reportType ?? "GENERAL",
    status: report.status,
    createdAt: (report.submissionDate ?? report.createdAt).toISOString(),
    authorName: report.user.name ?? "Unknown",
    reportingPeriodLabel: report.reportingPeriodLabel ?? null,
    workCompleted: report.workCompleted ?? null,
    tasksAccomplished: report.tasksAccomplished ?? null,
    ongoingTasks: report.ongoingTasks ?? null,
    challenges: report.challenges ?? null,
    solutionsImplemented: report.solutionsImplemented ?? null,
    upcomingPlans: report.upcomingPlans ?? null,
    progressPercentage: report.progressPercentage ?? null,
    filePath: report.filePath ?? null,
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        title="Staff Reports"
        description="Review the latest Daily, Weekly, and Monthly reports from your team and forward important items to Super Admin." 
      />
      <StaffReportsView reports={serializedReports} />
    </div>
  );
}
