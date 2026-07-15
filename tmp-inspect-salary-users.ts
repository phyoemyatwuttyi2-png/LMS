import { prisma } from './src/lib/prisma';
import { calculateLeaveEntitlements } from './src/LeaveCalculator';

async function main() {
  const now = new Date();
  const threeMonthsAgo = new Date(now);
  threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

  const employees = await prisma.user.findMany({
    where: {
      role: { not: 'SUPER_ADMIN' },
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
          status: 'APPROVED',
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
        },
      },
    },
  });

  const employee = employees.find((e) => e.employeeId === '18' || e.name === 'chan myae mg');
  console.log(JSON.stringify(employee, null, 2));

  const employeeWithRecentLeave = await Promise.all(
    employees.map(async (employee) => {
      let recentLeaveDays = 0;
      let leaveDaysThisMonth = 0;
      let usedLeaveDaysLast3Months = 0;

      for (const leave of employee.leaveRequests) {
        const totalDays = Number(leave.totalDays ?? 0);
        recentLeaveDays += totalDays;
        usedLeaveDaysLast3Months += totalDays;
      }

      const entitlements = employee.joinDate
        ? calculateLeaveEntitlements(new Date(employee.joinDate), 0, employee.employmentType ?? 'Permanent')
        : { annualLeave: 0, casualLeave: 0, medicalLeave: 0, unpaidMedicalLeave: 0, marriageLeave: 0, examinationLeave: 0, maternityLeaveDays: 0, maternityPaid: false, socialBereavementLeave: 0 };

      const remainingAnnualLeave = employee.leaveBalances
        .filter((b) => b.leaveType === 'ANNUAL')
        .reduce((sum, item) => sum + Math.max(0, (item.allocatedDays ?? 0) + (item.carriedForward ?? 0) - (item.usedDays ?? 0)), 0);
      const remainingCasualLeave = employee.leaveBalances
        .filter((b) => b.leaveType === 'CASUAL')
        .reduce((sum, item) => sum + Math.max(0, (item.allocatedDays ?? 0) + (item.carriedForward ?? 0) - (item.usedDays ?? 0)), 0);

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

  console.log('example transformed:', JSON.stringify(employeeWithRecentLeave.find((e) => e.employeeId === '18' || e.name === 'chan myae mg'), null, 2));
}

main().catch((err) => { console.error(err); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
