import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";
import ManagerReportForm from "@/components/manager/manager-report-form";
import { createManagerReport } from "@/app/actions/manager/reports";

export const metadata = { title: "New Report | Manager" };

export default async function NewReportPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const manager = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!manager) return null;

  return (
    <div className="space-y-8">
      <PageHeader title="New Report" description="Create a Daily, Weekly, or Monthly report and submit it to Super Admin." />
      <div className="surface-card p-6">
        <ManagerReportForm actionPath={createManagerReport} initialData={{ departmentName: manager.departmentName }} />
      </div>
    </div>
  );
}
