import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import dynamic from "next/dynamic";
import { countCarryoverDays, countCarryoverDaysInPeriod, calculateBusinessDaysInPeriod } from "@/lib/leaveUtils";
import { calculateLeaveEntitlements, computeRemainingAnnualLeaveForBonus } from "@/LeaveCalculator";

const SalaryPanel = dynamic(() => import("@/components/hr-admin/salary-panel"), { ssr: false });

export const metadata = { title: "Salary Calculation | Skylark LMS" };

export default async function SalaryPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) return null;

  const now = new Date();
  const threeMonthsAgo = new Date(now);
  threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

  const employees = await prisma.user.findMany({
    where: {
      role: { not: "SUPER_ADMIN" },
      isActive: true,
      blacklist: { is: null },
    },
    select: {
      id: true,
      name: true,
      employeeId: true,
      basicSalary: true,
      role: true,
      joinDate: true,
      employmentType: true,
      leaveBalances: {
        select: {
          leaveType: true,
          allocatedDays: true,
          usedDays: true,
          remainingDays: true,
          carriedForward: true,
        },
      },
      leaveRequests: {
        where: {
          status: "APPROVED",
          leaveType: { in: ["ANNUAL", "CASUAL", "UNPAID_MEDICAL"] },
          OR: [
            { startDate: { gte: threeMonthsAgo, lte: now } },
            { endDate: { gte: threeMonthsAgo, lte: now } },
            { AND: [{ startDate: { lte: threeMonthsAgo } }, { endDate: { gte: now } }] },
          ],
        },
        select: {
          startDate: true,
          endDate: true,
          totalDays: true,
          leaveType: true,
        },
      },
    },
  });

  const employeesWithRecentLeave = await Promise.all(
    employees.map(async (employee) => {
      let recentLeaveDays = 0;
      let leaveDaysThisMonth = 0;
      let usedLeaveDaysLast3Months = 0;

      for (const leave of employee.leaveRequests) {
        const totalDays = Number(leave.totalDays ?? 0);
        recentLeaveDays += totalDays;
        usedLeaveDaysLast3Months += totalDays;

        const overlapDays = leave.isHalfDay
          ? totalDays
          : await calculateBusinessDaysInPeriod(
              new Date(leave.startDate),
              new Date(leave.endDate),
              monthStart,
              monthEnd,
            );

        leaveDaysThisMonth += overlapDays;
      }

      const fallbackUsedDays = employee.leaveBalances
        .filter((b) => b.leaveType === "ANNUAL" || b.leaveType === "CASUAL")
        .reduce((sum, item) => sum + Math.max(0, item.usedDays ?? 0), 0);

      const leaveDaysUsedThisMonth = employee.leaveRequests.length === 0 ? fallbackUsedDays : leaveDaysThisMonth;

      const entitlements = employee.joinDate
        ? calculateLeaveEntitlements(new Date(employee.joinDate), 0, employee.employmentType ?? "Permanent")
        : {
            annualLeave: 0,
            casualLeave: 0,
            medicalLeave: 0,
            unpaidMedicalLeave: 0,
            marriageLeave: 0,
            examinationLeave: 0,
            maternityLeaveDays: 0,
            maternityPaid: false,
            socialBereavementLeave: 0,
          };

      const remainingAnnualLeave = computeRemainingAnnualLeaveForBonus(employee.leaveBalances);
      const remainingCasualLeave = employee.leaveBalances
        .filter((b) => b.leaveType === "CASUAL")
        .reduce((sum, item) => {
          const computedRemaining = Math.max(0, (item.allocatedDays ?? 0) + (item.carriedForward ?? 0) - (item.usedDays ?? 0));
          const remaining = Number.isFinite(item.remainingDays ?? NaN)
            ? Math.max(computedRemaining, item.remainingDays ?? 0)
            : computedRemaining;
          return sum + Math.max(0, remaining);
        }, 0);

      return {
        id: employee.id,
        name: employee.name,
        employeeId: employee.employeeId,
        basicSalary: employee.basicSalary,
        role: employee.role,
        hasRecentLeave: recentLeaveDays > 0,
        recentLeaveDays,
        usedLeaveDaysLast3Months,
        leaveDaysUsedThisMonth: leaveDaysThisMonth,
        monthlyAnnualEntitlement: entitlements.annualLeave / 12,
        monthlyCasualEntitlement: entitlements.casualLeave / 12,
        remainingAnnualLeave,
        remainingCasualLeave,
        leaveBalances: employee.leaveBalances,
      };
    }),
  );

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border p-6 bg-white">
        <SalaryPanel employees={employeesWithRecentLeave} />
      </div>
    </div>
  );
}
