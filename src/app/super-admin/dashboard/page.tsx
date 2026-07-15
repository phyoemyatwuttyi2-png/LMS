import Link from "next/link";
import {
  Users,
  UserCog,
  Clock,
  CheckCircle2,
} from "lucide-react";
import { getDashboardStats } from "@/app/actions/superAdmin/dashboard";
import { PageHeader } from "@/components/super-admin/page-header";
import { StatCard } from "@/components/super-admin/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Dashboard | Super Admin" };

const statusVariant = {
  PENDING: "warning" as const,
  APPROVED: "success" as const,
  REJECTED: "danger" as const,
  CANCELLED: "muted" as const,
};

export default async function SuperAdminDashboardPage() {
  const stats = await getDashboardStats();

  return (
    <div className="space-y-8">
      <PageHeader
        title="Super Admin Dashboard"
        description="Monitor the most important HR metrics and review recent leave activity in a clean executive view."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard href="/super-admin/hr-admins" title="HR Admins" value={stats.totalHrAdmins} icon={UserCog} accent="purple" />
        <StatCard href="/super-admin/employees" title="Employee profiles" value={stats.totalStaff} icon={Users} accent="blue" />
        <StatCard href="/super-admin/requests" title="Pending leave approvals" value={stats.pendingLeaves} icon={Clock} accent="amber" />
        <StatCard href="/super-admin/reports" title="Approved leaves" value={stats.approvedLeaves} icon={CheckCircle2} accent="green" />
      </div>

      <section>
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Quick actions</h2>
            <p className="text-sm text-slate-600">Go directly to the most important Super Admin sections.</p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Link href="/super-admin/employees">
            <Card className="cursor-pointer hover:-translate-y-0.5 transition-transform">
              <CardHeader>
                <CardTitle className="text-base">Employee Profiles</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">Review and search staff profiles across the organization.</p>
              </CardContent>
            </Card>
          </Link>
          <Link href="/super-admin/hr-admins">
            <Card className="cursor-pointer hover:-translate-y-0.5 transition-transform">
              <CardHeader>
                <CardTitle className="text-base">HR Admins</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">Manage HR admin access, roles, and supervisors.</p>
              </CardContent>
            </Card>
          </Link>
          <Link href="/super-admin/reports">
            <Card className="cursor-pointer hover:-translate-y-0.5 transition-transform">
              <CardHeader>
                <CardTitle className="text-base">Reports</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">Open detailed leave analytics and export reports.</p>
              </CardContent>
            </Card>
          </Link>
        </div>
      </section>

      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Recent leave activity</CardTitle>
            <p className="text-sm text-slate-500">Track leave requests and approvals without handling staff directly.</p>
          </div>
          <Link href="/super-admin/reports" className="text-sm font-semibold text-slate-900 hover:underline">
            Explore full reports
          </Link>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-3 pr-4 font-medium">Employee</th>
                  <th className="pb-3 pr-4 font-medium">Department</th>
                  <th className="pb-3 pr-4 font-medium">Type</th>
                  <th className="pb-3 pr-4 font-medium">Period</th>
                  <th className="pb-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {stats.recentLeaves.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-muted-foreground">
                      No leave activities yet
                    </td>
                  </tr>
                ) : (
                  stats.recentLeaves.map((leave) => (
                    <tr key={leave.id} className="border-b last:border-0">
                      <td className="py-3 pr-4 font-medium">{leave.employeeName}</td>
                      <td className="py-3 pr-4">{leave.department}</td>
                      <td className="py-3 pr-4">{leave.leaveType}</td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {formatDate(leave.startDate)} – {formatDate(leave.endDate)}
                      </td>
                      <td className="py-3">
                        <Badge variant={statusVariant[leave.status as keyof typeof statusVariant]}>
                          {leave.status}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

       
