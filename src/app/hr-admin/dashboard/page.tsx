import Link from "next/link";
import { FileText, Users, Building2, Clock, ShieldCheck } from "lucide-react";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth-options";
import { isHrUser, isHrHeadOfDepartment } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";
import { StatCard } from "@/components/super-admin/stat-card";
import { getMyanmarPublicHolidays } from "@/lib/myanmarHolidays";
import { Card, CardContent } from "@/components/ui/card";

import CalendarLoader from "@/components/hr-admin/calendar-loader";

export const metadata = {
  title: "HR Admin Dashboard | Skylark LMS",
};

export default async function HrAdminDashboardPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) return null;

  // If the user is explicitly an HR Head (HR_HOD), send them to the HOD dashboard
  if (session.user.role === "HR_HOD") {
    redirect("/hr-admin/hod-dashboard");
  }

  const isHod = await isHrHeadOfDepartment(session);

  const [activeStaffCount, totalLeaves, departmentsCount, pendingResignationCount, dbHolidays, restrictedDates, leaveRequests] = await Promise.all([
    prisma.user.count({ where: { role: "EMPLOYEE", isActive: true } }),
    prisma.leaveRequest.count(),
    prisma.department.count(),
    prisma.resignationRequest.count({
      where: {
        user: { role: { not: { in: ['MANAGER', 'HR_ADMIN'] } } },
        status: { in: ["PENDING_MANAGER", "PENDING", "HR_ACKNOWLEDGED", "PENDING_SUPERADMIN"] },
      },
    }),
    prisma.companyHoliday.findMany({ orderBy: { date: "asc" } }),
    prisma.restrictedDate.findMany({
      where: { managerId: null },
      orderBy: { date: "asc" },
    }),
    prisma.leaveRequest.findMany({
      where: {
        status: { in: ["PENDING", "APPROVED"] },
      },
      include: { user: { select: { name: true, position: true, departmentName: true, departmentId: true } } },
      orderBy: { startDate: "asc" },
    }),
  ]);

  // Merge with Gregorian holidays
  const currentYear = new Date().getFullYear();
  const yearsToGenerate = [currentYear - 1, currentYear, currentYear + 1, currentYear + 2];
  const gregHolidays: any[] = [];
  for (const y of yearsToGenerate) {
    const list = getMyanmarPublicHolidays(y);
    for (const h of list) {
      gregHolidays.push({ id: `greg-${h.date}`, name: h.name, date: new Date(h.date), description: h.description || null });
    }
  }

  const allHolidaysMap = new Map<string, any>();
  for (const h of gregHolidays) allHolidaysMap.set(h.date.toISOString().slice(0, 10), h);
  for (const h of dbHolidays) allHolidaysMap.set(h.date.toISOString().slice(0, 10), h);
  const holidays = Array.from(allHolidaysMap.values()).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return (
    <div className="page-container space-y-8">
      <PageHeader
        title="HR Admin Dashboard"
        description="Complete employee oversight, leave trends, payroll calculation, and notifications in one centralized HR workspace."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Active staff" value={activeStaffCount} icon={Users} accent="blue" />
        <StatCard title="Total leave records" value={totalLeaves} icon={FileText} accent="rose" />
        <StatCard title="Departments" value={departmentsCount} icon={Building2} accent="green" />
        <StatCard title="Pending resignations" value={pendingResignationCount} icon={Clock} accent="amber" />
      </div>
      {/* HOD card removed per request */}
      <div className="space-y-4">
        <Card className="rounded-[28px] border border-slate-200 shadow-sm shadow-slate-900/5 bg-white">
          <CardContent>
            <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">HR Calendar</h2>
                <p className="mt-1 text-sm text-slate-600">Review public holidays, restricted dates, and leave coverage for the HR team.</p>
              </div>
            </div>
            <CalendarLoader holidays={holidays} restrictedDates={restrictedDates} leaveRequests={leaveRequests} userRole="HR_ADMIN" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
