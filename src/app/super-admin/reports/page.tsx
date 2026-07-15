import {
  getLeaveReports,
  getDepartmentsForFilter,
  getEmployeesForFilter,
} from "@/app/actions/superAdmin/reports";
import { ReportsManager } from "@/components/super-admin/reports-manager";

export const metadata = { title: "Reports | Super Admin" };

export default async function ReportsPage() {
  const year = new Date().getFullYear();
  const [reportData, departments, employees] = await Promise.all([
    getLeaveReports({ year }),
    getDepartmentsForFilter(),
    getEmployeesForFilter(),
  ]);
   
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Reports & System Overview</h1>
        <p className="text-muted-foreground">
          View leave reports, analytics, trends, and export to PDF or Excel.
        </p>
      </div>
      <ReportsManager
        initialData={reportData}
        departments={departments}
        employees={employees}
        defaultYear={year}
      />
    </div>
  );
}
