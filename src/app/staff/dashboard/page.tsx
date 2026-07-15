import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";
import { LeaveBalanceSummaryTable } from "@/components/staff/leave-balance-summary-table";
import CalendarLoader from "@/components/hr-admin/calendar-loader";
import { getMyanmarPublicHolidays } from "@/lib/myanmarHolidays";
import { normalizeEmploymentType } from "@/lib/leaveEntitlements";
import { areTeamNamesEquivalent, normalizeName } from "@/lib/utils";

export const metadata = {
  title: "Staff Dashboard | Skylark LMS",
};

export default async function StaffDashboardPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== "EMPLOYEE") return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { joinDate: true, employmentType: true, position: true, departmentName: true, department: { select: { name: true } } },
  });

  if (!user) {
    return (
      <div className="p-8">
        <p className="text-red-600">User data not found.</p>
      </div>
    );
  }

  const staffTeamName = normalizeName(user.departmentName || user.department?.name || "");

  const [leaveBalances, requests] = await Promise.all([
    prisma.leaveBalance.findMany({ where: { userId: session.user.id } }),
    prisma.leaveRequest.findMany({ where: { userId: session.user.id }, orderBy: { createdAt: "desc" } }),
  ]);

  // Load calendar data for staff dashboard
  const [dbHolidays, rawRestrictedDates, leaveRequests] = await Promise.all([
    prisma.companyHoliday.findMany({ orderBy: { date: "asc" } }),
    prisma.restrictedDate.findMany({ orderBy: { date: "asc" } }),
    prisma.leaveRequest.findMany({ where: { status: { in: ["PENDING", "APPROVED"] } }, include: { user: { select: { name: true, position: true, departmentName: true } } }, orderBy: { startDate: "asc" } }),
  ]);
  const restrictedDates = rawRestrictedDates.filter((restricted) => {
    const teamName = normalizeName(restricted.teamName);
    return !teamName || teamName === "all" || areTeamNamesEquivalent(restricted.teamName, staffTeamName);
  });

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

  const isRestrictedEmployee = ["probation", "intern"].includes(normalizeEmploymentType(user.employmentType).toLowerCase());

  return (
    <div className="space-y-8">
      <PageHeader
        title="Staff Dashboard"
        description="Submit requests, review history, and stay up to date with notifications in a consistent employee workspace."
      />

      {!isRestrictedEmployee && (
        <LeaveBalanceSummaryTable leaveBalances={leaveBalances} requests={requests} />
      )}

      <div>
        <h3 className="text-lg font-semibold">Calendar</h3>
        <CalendarLoader holidays={holidays} restrictedDates={restrictedDates} leaveRequests={leaveRequests} userRole="EMPLOYEE" userTeamName={staffTeamName} />
      </div>
    </div>
  );
}
