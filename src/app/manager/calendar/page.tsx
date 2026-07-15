import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";
import CalendarLoader from "@/components/hr-admin/calendar-loader";
import { getMyanmarPublicHolidays } from "@/lib/myanmarHolidays";
import { normalizeName } from "@/lib/utils";

export const metadata = {
  title: "Manager Calendar | Skylark LMS",
};

export default async function ManagerCalendarPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return null;

  const manager = await prisma.user.findUnique({ where: { id: session.user.id }, include: { headedDepartment: true } });
  if (!manager) return null;

  const deptId = manager.headedDepartment?.id ?? manager.departmentId ?? null;
  const deptName = normalizeName(manager.departmentName ?? manager.headedDepartment?.name ?? "");
  const deptFilters: any[] = [];
  if (deptId) deptFilters.push({ user: { departmentId: deptId } });
  if (deptName) deptFilters.push({ user: { departmentName: deptName } });

  const [dbHolidays, rawRestrictedDates, leaveRequests] = await Promise.all([
    prisma.companyHoliday.findMany({ orderBy: { date: "asc" } }),
    prisma.restrictedDate.findMany({ orderBy: { date: "asc" } }),
    prisma.leaveRequest.findMany({
      // Only include staff-submitted leaves (exclude manager-originated submissions)
      where: {
        status: "APPROVED",
        NOT: { managerNotes: { contains: "createdByManager:true" } } as any,
        OR: [{ managerId: manager.id }, { managerId: null }],
        ...(deptFilters.length > 0 ? { OR: deptFilters } : {}),
      },
      include: { user: { select: { name: true, position: true, departmentName: true } } },
      orderBy: { startDate: "asc" },
    }),
  ]);
  const restrictedDates = rawRestrictedDates.filter((restricted) => {
    const teamName = normalizeName(restricted.teamName);
    return (
      !teamName ||
      teamName === "all" ||
      teamName === deptName ||
      restricted.managerId === manager.id
    );
  });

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
    <div className="space-y-8">
      <PageHeader title="Team Calendar" description="View public holidays, restricted dates and team leave on a unified calendar." />

      <div className="space-y-4">
        <CalendarLoader holidays={holidays} restrictedDates={restrictedDates} leaveRequests={leaveRequests} userRole="MANAGER" userTeamName={deptName} />
      </div>
    </div>
  );
}
