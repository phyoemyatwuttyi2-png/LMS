import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/super-admin/stat-card";
import CalendarLoader from "@/components/hr-admin/calendar-loader";
import { getMyanmarPublicHolidays } from "@/lib/myanmarHolidays";
import dynamic from "next/dynamic";
import { areTeamNamesEquivalent, normalizeName } from "@/lib/utils";
import { Users, Clock, Calendar as CalendarIcon } from "lucide-react";

const ResignationFormClient = dynamic(() => import("@/components/staff/ResignationForm"), { ssr: false });

export const metadata = {
  title: "Manager Dashboard | Skylark LMS",
};

const statusVariant = {
  PENDING: "warning" as const,
  APPROVED: "success" as const,
  REJECTED: "danger" as const,
};

export default async function ManagerDashboardPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const manager = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: { headedDepartment: true },
  });

  // Gather comprehensive metrics scoped to this manager's headed department
  let teamCount = 0;
  let pendingApprovals = 0;
  let upcomingLeaves = 0;
  let team: any[] = [];
  let approvedLeaves = 0;
  let rejectedLeaves = 0;
  let totalEmployees = 0;
  let departmentsCount = await prisma.department.count();
  let unassignedEmployees = await prisma.user.count({ where: { departmentId: null, isActive: true } });

  const deptId = manager?.headedDepartment?.id ?? manager?.departmentId ?? null;
  const deptName = manager?.departmentName ?? manager?.headedDepartment?.name ?? null;
  const deptFilters: any[] = [];
  if (deptId) deptFilters.push({ user: { departmentId: deptId } });
  if (deptName) deptFilters.push({ user: { departmentName: deptName } });

  if (manager && deptFilters.length > 0) {
    totalEmployees = await prisma.user.count({
      where: { OR: deptFilters.map((filter) => filter.user), isActive: true, id: { not: manager.id } },
    });

    // Use distinct positions as a proxy for 'teams' inside the department
    const positions = await prisma.user.findMany({
      where: { OR: deptFilters.map((filter) => filter.user), isActive: true, id: { not: manager.id } },
      select: { position: true },
    });
    teamCount = new Set(positions.map((p) => p.position || "")).size;

    // Use the same manager approvals scope as the approvals page.
    const leaveRequestFilter = {
      AND: [
        {
          OR: [
            { managerNotes: null },
            { managerNotes: { not: { contains: "createdByManager:true" } } as any },
          ],
        },
        {
          OR: [
            ...deptFilters,
            { managerId: manager.id },
          ],
        },
      ],
    };

    pendingApprovals = await prisma.leaveRequest.count({ where: { ...leaveRequestFilter, status: "PENDING" } });
    approvedLeaves = await prisma.leaveRequest.count({ where: { ...leaveRequestFilter, status: "APPROVED" } });
    rejectedLeaves = await prisma.leaveRequest.count({ where: { ...leaveRequestFilter, status: "REJECTED" } });

    upcomingLeaves = await prisma.leaveRequest.count({
      where: {
        AND: [
          leaveRequestFilter,
          { status: { in: ["PENDING", "APPROVED"] } },
          { startDate: { gte: new Date() } },
          { user: { AND: [{ OR: deptFilters.map((filter) => filter.user) }, { isActive: true }] } },
        ],
      },
    });

    team = await prisma.user.findMany({
      where: { OR: deptFilters.map((filter) => filter.user), id: { not: manager.id }, isActive: true },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        position: true,
        leaveRequests: {
          where: {
            startDate: { gte: new Date() },
            managerNotes: { not: { contains: "createdByManager:true" } } as any,
            OR: [{ managerId: manager.id }, { managerId: null }],
          },
          select: { id: true, status: true, startDate: true, endDate: true },
        },
      },
      orderBy: { name: "asc" },
    });
  }

  // Load calendar data scoped to this manager's department
  let holidays: any[] = [];
  let restrictedDates: any[] = [];
  let deptLeaveRequests: any[] = [];
  if (deptFilters.length > 0) {
    const deptNameNorm = normalizeName(deptName);
    const [dbHolidays, dbRestricted, leaves] = await Promise.all([
      prisma.companyHoliday.findMany({ orderBy: { date: "asc" } }),
      prisma.restrictedDate.findMany({ orderBy: { date: "asc" } }),
      prisma.leaveRequest.findMany({
        where: {
          status: "APPROVED",
          ...(deptFilters.length > 0 ? { OR: deptFilters } : {}),
        },
        include: { user: { select: { name: true, position: true, departmentName: true, departmentId: true } } },
        orderBy: { startDate: "asc" },
      }),
    ]);

    restrictedDates = dbRestricted.filter((restricted) => {
      const teamName = normalizeName(restricted.teamName);
      return !teamName || teamName === "all" || teamName === deptNameNorm || (manager && restricted.managerId === manager.id);
    });

    // merge gregorian public holidays like HR dashboard
    const currentYear = new Date().getFullYear();
    const yearsToGenerate = [currentYear - 1, currentYear, currentYear + 1];
    const gregHolidays: any[] = [];
    for (const y of yearsToGenerate) {
      const list = getMyanmarPublicHolidays(y);
      for (const h of list) gregHolidays.push({ id: `greg-${h.date}`, name: h.name, date: new Date(h.date), description: h.description || null });
    }

    const allHolidaysMap = new Map<string, any>();
    for (const h of gregHolidays) allHolidaysMap.set(h.date.toISOString().slice(0, 10), h);
    for (const h of dbHolidays) allHolidaysMap.set(h.date.toISOString().slice(0, 10), h);
    holidays = Array.from(allHolidaysMap.values()).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    deptLeaveRequests = leaves;
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Manager Dashboard"
        description="Manage your team's leave requests, approvals and schedules from a clear manager workspace."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard title="Active staff" value={totalEmployees} icon={Users} accent="blue" />
        <StatCard title="Pending approvals" value={pendingApprovals} icon={Clock} accent="rose" />
        <StatCard title="Upcoming leaves" value={upcomingLeaves} icon={CalendarIcon} accent="green" />
      </div>

      <div className="space-y-4">
        <CalendarLoader holidays={holidays} restrictedDates={restrictedDates} leaveRequests={deptLeaveRequests} userRole="MANAGER" userTeamName={deptName} />
      </div>

    </div>
  );
}
