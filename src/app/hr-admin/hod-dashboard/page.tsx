import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { isHrUser, isHrHeadOfDepartment } from "@/lib/session";
import { PageHeader } from "@/components/super-admin/page-header";
import { Card, CardContent } from "@/components/ui/card";
import CalendarLoader from "@/components/hr-admin/calendar-loader";
import { getMyanmarPublicHolidays } from "@/lib/myanmarHolidays";
import { Building2, Users, FileText, Clock } from "lucide-react";

// LeaveRequestActions and HodResignationTable removed from HOD dashboard

export const metadata = {
  title: "HR HOD Dashboard | Skylark LMS",
};

export default async function HodDashboardPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) {
    redirect("/login");
  }

  const isHod = await isHrHeadOfDepartment(session);
  if (!isHod) {
    redirect("/hr-admin/dashboard");
  }

  const [pendingResignations, hrAdmins, departmentsCount, activeStaffCount, dbHolidays, restrictedDates, allLeaveRequests] = await Promise.all([
    prisma.resignationRequest.findMany({
      where: {
        status: "PENDING_MANAGER",
        user: { role: "HR_ADMIN" },
      },
      include: { user: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.user.count({ where: { role: "HR_ADMIN", isActive: true } }),
    prisma.department.count(),
    prisma.user.count({ where: { role: "EMPLOYEE", isActive: true } }),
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
    // removed HR admin-specific pending leave queries
  ]);

  const resignationData = pendingResignations.map((request) => ({
    id: request.id,
    user: request.user ? { id: request.user.id, name: request.user.name, email: request.user.email } : null,
    resignationDate: request.resignationDate.toISOString().slice(0, 10),
    reason: request.reason,
    status: request.status,
  }));

  // leaveRequestsForActions removed

  const currentYear = new Date().getFullYear();
  const yearsToGenerate = [currentYear - 1, currentYear, currentYear + 1, currentYear + 2];
  const gregHolidays: any[] = [];
  for (const year of yearsToGenerate) {
    const list = getMyanmarPublicHolidays(year);
    for (const holiday of list) {
      gregHolidays.push({ id: `greg-${holiday.date}`, name: holiday.name, date: new Date(holiday.date), description: holiday.description || null });
    }
  }

  const allHolidaysMap = new Map<string, any>();
  for (const holiday of gregHolidays) allHolidaysMap.set(holiday.date.toISOString().slice(0, 10), holiday);
  for (const holiday of dbHolidays) allHolidaysMap.set(holiday.date.toISOString().slice(0, 10), holiday);
  const holidays = Array.from(allHolidaysMap.values()).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return (
    <div className="page-container space-y-8">
      <PageHeader
        title="HR HOD Dashboard"
        description="Review HR admin resignations and access HR leadership tools for department-approved requests."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent>
            <div className="flex items-center gap-4">
              <Users className="h-6 w-6 text-blue-600" />
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Active staff</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{activeStaffCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className="flex items-center gap-4">
              <FileText className="h-6 w-6 text-rose-600" />
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">HR admins</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{hrAdmins}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className="flex items-center gap-4">
              <Building2 className="h-6 w-6 text-green-600" />
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Departments</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{departmentsCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <div className="flex items-center gap-4">
              <Clock className="h-6 w-6 text-amber-600" />
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Pending HR resignations</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{resignationData.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-[28px] border border-slate-200 shadow-sm shadow-slate-900/5 bg-white">
        <CardContent>
          <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">HR Calendar</h2>
              <p className="mt-1 text-sm text-slate-600">Review public holidays, restricted dates, and leave coverage from the HR-HOD dashboard.</p>
            </div>
          </div>
          <CalendarLoader holidays={holidays} restrictedDates={restrictedDates} leaveRequests={allLeaveRequests} userRole="HR_ADMIN" />
        </CardContent>
      </Card>

      {/* HR Admin Leave Approvals and Resignation Reviews removed from HOD dashboard */}
    </div>
  );
}
