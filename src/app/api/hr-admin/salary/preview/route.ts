import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  calculateNetSalary,
  calculateAnnualBonus,
  calculateSalaryLeaveFund,
  computeRemainingAnnualLeaveForBonus,
  calculateLeaveEntitlements,
  calculateAttendanceBonus,
  calculateOvertime,
} from "@/LeaveCalculator";
import { countCarryoverDays, calculateBusinessDaysInPeriod, isHoliday } from "@/lib/leaveUtils";
import { getMonthlyAttendanceSummary } from '@/lib/attendance-summary';
import { resolveSalaryTargetUsers } from "@/lib/salary-send-targets";
import { resolveSalaryDateRange } from "@/lib/salary-date-range";
import { summarizeOvertimeSchedulesByDayType, computeApprovedOvertimeBySchedule } from "@/lib/overtime-breakdown";
import { calculateAttendanceDeductionTotal } from "@/lib/attendanceDeduction";
import { getTaskOverdueDeductionsByUser } from "@/lib/task-overdue-deduction";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const { salaryMonth, salaryPeriod, salaryPeriodStart, salaryPeriodEnd, overrides = {} } = body;
  const targetUsers = resolveSalaryTargetUsers(
    (await prisma.user.findMany({
      where: {
        AND: [
          { basicSalary: { not: null } },
          { isActive: true },
          { blacklist: { is: null } },
          { role: { not: "SUPER_ADMIN" } },
          {
            OR: [
              { role: { in: ["EMPLOYEE", "MANAGER", "HR_ADMIN", "HR_HOD"] } },
              { headedDepartment: { isNot: null } },
            ],
          },
        ],
      },
      select: { id: true, employeeId: true, role: true },
    })),
    body,
  );

  const asOfDate = salaryPeriod === "Custom" && salaryPeriodStart
    ? new Date(salaryPeriodStart)
    : body.asOfDate
    ? new Date(body.asOfDate)
    : new Date();
  const { startDate: monthStart, endDate: monthEnd } = resolveSalaryDateRange({
    salaryPeriod,
    salaryPeriodStart,
    salaryPeriodEnd,
    asOfDate,
  });

  try {
    const users = await prisma.user.findMany({
      where: {
        AND: [
          { id: { in: targetUsers.map((user) => user.id) } },
          { basicSalary: { not: null } },
          { isActive: true },
          { blacklist: { is: null } },
          { role: { not: "SUPER_ADMIN" } },
          {
            OR: [
              { role: { in: ["EMPLOYEE", "MANAGER", "HR_ADMIN", "HR_HOD"] } },
              { headedDepartment: { isNot: null } },
            ],
          },
        ],
      },
      include: {
        leaveBalances: {
          select: { leaveType: true, allocatedDays: true, usedDays: true, remainingDays: true, carriedForward: true },
        },
      },
    });

    const overdueDeductions = await getTaskOverdueDeductionsByUser(users.map((user) => user.id), monthStart, monthEnd);

    let totalAmount = 0;
    let totalBonusAmount = 0;
    const samples: Array<{
      id: string;
      name: string;
      employeeId?: string | null;
      basicSalary?: number;
      ssbDeduction?: number;
      lateDeduction?: number;
      incomeTax?: number;
      computedSalary: number;
      annualBonus: number;
      unleaveBonus: number;
      leaveFundDeduction: number;
      leaveDaysUsedThisMonth: number;
      leaveDaysUsedAnnualThisMonth?: number;
      leaveDaysUsedCasualThisMonth?: number;
      leaveDaysUsedUnpaidThisMonth?: number;
      totalApprovedLeaveDays?: number;
      hasFullBonus: boolean;
      attendanceBonus: number;
      overtimeBonus?: number;
      approvedWeekdayOvertimeHours?: number;
      approvedSaturdayOvertimeHours?: number;
      approvedSundayOvertimeHours?: number;
      approvedHolidayOvertimeHours?: number;
      approvedOvertimeDerived?: boolean;
    }> = [];

    for (const u of users) {
      const basic = Number(u.basicSalary ?? 0);
      const joinDate = u.joinDate ? new Date(u.joinDate) : null;
      const bonusAnnualLeave = computeRemainingAnnualLeaveForBonus(u.leaveBalances);

      let usedLeaveDaysLast3Months = 0;
      if (joinDate) {
        const threeMonthsAgo = new Date(asOfDate);
        threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

        const leaveAgg = await prisma.leaveRequest.aggregate({
          _sum: { totalDays: true },
          where: {
            userId: u.id,
            status: "APPROVED",
            startDate: { gte: threeMonthsAgo, lte: asOfDate },
            leaveType: { not: "REPLACEMENT" },
          },
        });

        usedLeaveDaysLast3Months = Number(leaveAgg._sum.totalDays ?? 0);
      }

      const bonusResult = joinDate
        ? calculateAnnualBonus({
            basicSalary: basic,
            joinDate,
            unusedLeaveDays: bonusAnnualLeave,
            asOfDate,
            employmentType: u.employmentType ?? "Permanent",
            usedLeaveDaysLast3Months,
          })
        : { isEligibleMonth: false, hasFullBonus: false, annualBonus: 0, unleaveBonus: 0, totalBonus: 0 };

      // Determine leave days used this month from approved leave requests overlapping the month
      let leaveDaysUsedThisMonth = 0;
      let leaveDaysUsedAnnualThisMonth = 0;
      let leaveDaysUsedCasualThisMonth = 0;
      let leaveDaysUsedUnpaidThisMonth = 0;
      const leaveRequests = await prisma.leaveRequest.findMany({
        where: {
          userId: u.id,
          status: 'APPROVED',
          leaveType: { not: 'REPLACEMENT' },
          OR: [
            { startDate: { gte: monthStart, lte: monthEnd } },
            { endDate: { gte: monthStart, lte: monthEnd } },
            { AND: [{ startDate: { lte: monthStart } }, { endDate: { gte: monthEnd } }] },
          ],
        },
        select: { startDate: true, endDate: true, leaveType: true, isHalfDay: true, totalDays: true },
      });
      let totalApprovedLeaveDays = 0;
      for (const lr of leaveRequests) {
        const s = new Date(lr.startDate as any);
        const e = new Date(lr.endDate as any);
        const days = lr.isHalfDay
          ? Number(lr.totalDays ?? 0)
          : await calculateBusinessDaysInPeriod(s, e, monthStart, monthEnd);
        totalApprovedLeaveDays += days;

        if (lr.leaveType === 'ANNUAL') {
          leaveDaysUsedAnnualThisMonth += days;
        } else if (lr.leaveType === 'CASUAL' || lr.leaveType === 'EMERGENCY') {
          leaveDaysUsedCasualThisMonth += days;
        } else if (lr.leaveType === 'UNPAID_MEDICAL') {
          leaveDaysUsedUnpaidThisMonth += days;
        }
      }
      leaveDaysUsedThisMonth = leaveDaysUsedAnnualThisMonth + leaveDaysUsedCasualThisMonth + leaveDaysUsedUnpaidThisMonth;
      // If there are no approved leave requests overlapping this salary period,
      // we must not deduct leave fund based on cumulative usedDays from leave balances.
      // Leave days remain zero unless there are approved requests within the salary period.

      const entitlements = joinDate
        ? calculateLeaveEntitlements(joinDate, 0, u.employmentType ?? "Permanent")
        : { annualLeave: 0, casualLeave: 0, medicalLeave: 0, unpaidMedicalLeave: 0, marriageLeave: 0, examinationLeave: 0, maternityLeaveDays: 0, maternityPaid: false, socialBereavementLeave: 0 };

      const remainingAnnualLeave = u.leaveBalances
        .filter((b) => b.leaveType === "ANNUAL")
        .reduce((sum, item) => sum + Math.max(0, Number(item.allocatedDays ?? 0) + Number(item.carriedForward ?? 0) - Number(item.usedDays ?? 0)), 0);

      const remainingCasualLeave = u.leaveBalances
        .filter((b) => b.leaveType === "CASUAL")
        .reduce((sum, item) => sum + Math.max(0, Number(item.allocatedDays ?? 0) + Number(item.carriedForward ?? 0) - Number(item.usedDays ?? 0)), 0);

      const leaveFundResult = calculateSalaryLeaveFund({
        basicSalary: basic,
        monthlyAnnualEntitlement: entitlements.annualLeave / 12,
        monthlyCasualEntitlement: entitlements.casualLeave / 12,
        remainingAnnualLeave,
        remainingCasualLeave,
        leaveDaysUsedThisMonth,
        leaveDaysUsedAnnualThisMonth,
        leaveDaysUsedCasualThisMonth,
        leaveDaysUsedUnpaidThisMonth,
      });

      const attendanceBonus = leaveDaysUsedThisMonth > 0 ? 0 : calculateAttendanceBonus(usedLeaveDaysLast3Months);
      const ssbDeduction = Math.max(0, basic * 0.05);

      let scheduleWeekdayHours = 0;
      let scheduleSaturdayHours = 0;
      let scheduleSundayHours = 0;
      let scheduleHolidayHours = 0;
      let approvedOvertimeDerived = false;

      // Compute overtime bonus from approved overtime schedules only
      let overtimeBonus = 0;
      try {
        const monthString = salaryMonth ?? `${asOfDate.getFullYear()}-${String(asOfDate.getMonth() + 1).padStart(2, '0')}`;
        const attendanceOtHours = 0;

        const otSchedules = await prisma.overtimeSchedule.findMany({
          where: {
            userId: u.id,
            status: 'APPROVED',
            OR: [
              { startDateTime: { gte: monthStart, lte: monthEnd } },
              { endDateTime: { gte: monthStart, lte: monthEnd } },
              { AND: [{ startDateTime: { lte: monthStart } }, { endDateTime: { gte: monthEnd } }] },
            ],
          },
          select: {
            totalHours: true,
            startDateTime: true,
            endDateTime: true,
            approvedWeekdayOvertimeHours: true,
            approvedSaturdayOvertimeHours: true,
            approvedSundayOvertimeHours: true,
            approvedHolidayOvertimeHours: true,
          },
        });

        // Sum persisted approved attributed hours across schedules (if any)
        let totalApprovedWeekday = 0;
        let totalApprovedSaturday = 0;
        let totalApprovedSunday = 0;
        let totalApprovedHoliday = 0;
        let approvedOvertimeDerived = false;

        for (const schedule of otSchedules) {
          const persistedWeekday = Number(schedule.approvedWeekdayOvertimeHours ?? 0);
          const persistedSaturday = Number(schedule.approvedSaturdayOvertimeHours ?? 0);
          const persistedSunday = Number(schedule.approvedSundayOvertimeHours ?? 0);
          const persistedHoliday = Number(schedule.approvedHolidayOvertimeHours ?? 0);

          if (persistedWeekday || persistedSaturday || persistedSunday || persistedHoliday) {
            totalApprovedWeekday += persistedWeekday;
            totalApprovedSaturday += persistedSaturday;
            totalApprovedSunday += persistedSunday;
            totalApprovedHoliday += persistedHoliday;
          } else {
            const derived = await computeApprovedOvertimeBySchedule(
              { startDateTime: schedule.startDateTime, endDateTime: (schedule as any).endDateTime, totalHours: schedule.totalHours },
              async (date) => isHoliday(date),
            );
            totalApprovedWeekday += derived.approvedWeekdayOvertimeHours;
            totalApprovedSaturday += derived.approvedSaturdayOvertimeHours;
            totalApprovedSunday += derived.approvedSundayOvertimeHours;
            totalApprovedHoliday += derived.approvedHolidayOvertimeHours;
            approvedOvertimeDerived = true;
          }
        }

        const scheduleOtHours = totalApprovedWeekday + totalApprovedSaturday + totalApprovedSunday + totalApprovedHoliday;
        const overtimeHours = attendanceOtHours + scheduleOtHours;
        const overtimeResult = calculateOvertime(basic, overtimeHours, 30, { role: u.role ?? undefined });
        overtimeBonus = Number(overtimeResult.overtimePay ?? 0);

        scheduleWeekdayHours = totalApprovedWeekday;
        scheduleSaturdayHours = totalApprovedSaturday;
        scheduleSundayHours = totalApprovedSunday;
        scheduleHolidayHours = totalApprovedHoliday;
      } catch (err) {
        overtimeBonus = 0;
      }

      const totalBonus = attendanceBonus + bonusResult.totalBonus;
      // compute a sensible non-zero income tax for preview (fallback to 5% of basic salary, min 1)
      const hrOverrideForUser = (overrides as Record<string, { incomeTax?: number; lateDeduction?: number; leaveDays?: number }>)[u.id] ?? {};
      const previewIncomeTax = hrOverrideForUser.incomeTax ?? Math.max(1, Math.round(basic * 0.05));
      // Recalculate late fund from fingerprint attendance records for the month using the 08:30–17:30 office window
      let lateFund = 0;
      if (u.employeeId) {
        const attendanceRecords = await prisma.fingerprintAttendanceRecord.findMany({
          where: { employeeId: u.employeeId, date: { gte: monthStart, lte: monthEnd } },
          select: { checkInTime: true, checkOutTime: true, deductionAmount: true, status: true },
        });

        lateFund = calculateAttendanceDeductionTotal(
          attendanceRecords.map((record) => ({
            checkInTime: record.checkInTime,
            checkOutTime: record.checkOutTime,
            basicSalary: basic,
            status: record.status,
          })),
        );
      }
      lateFund = hrOverrideForUser.lateDeduction ?? lateFund;

      const overdueDeduction = Number(overdueDeductions[u.id] ?? 0);
      const { netSalary } = calculateNetSalary({
        basicSalary: basic,
        bonus: totalBonus,
        overtimeBonus,
        lateFund,
        leaveFund: leaveFundResult.leaveFundDeduction + overdueDeduction,
        ssbDeduction,
        incomeTax: previewIncomeTax,
      });

      totalAmount += netSalary;
      totalBonusAmount += bonusResult.totalBonus;

      samples.push({
        id: u.id,
        name: u.name,
        employeeId: u.employeeId,
        computedSalary: netSalary,
        basicSalary: basic,
        ssbDeduction: ssbDeduction,
        lateDeduction: lateFund,
        leaveFundDeduction: leaveFundResult.leaveFundDeduction,
        overdueDeduction,
        incomeTax: previewIncomeTax,
        annualBonus: bonusResult.annualBonus,
        unleaveBonus: bonusResult.unleaveBonus,
        leaveDaysUsedThisMonth,
        leaveDaysUsedAnnualThisMonth,
        leaveDaysUsedCasualThisMonth,
        leaveDaysUsedUnpaidThisMonth,
        totalApprovedLeaveDays,
        hasFullBonus: bonusResult.hasFullBonus,
        attendanceBonus,
        overtimeBonus,
        // per-day-type approved overtime hours from schedules
        approvedWeekdayOvertimeHours: scheduleWeekdayHours ?? 0,
        approvedSaturdayOvertimeHours: scheduleSaturdayHours ?? 0,
        approvedSundayOvertimeHours: scheduleSundayHours ?? 0,
        approvedHolidayOvertimeHours: scheduleHolidayHours ?? 0,
        approvedOvertimeDerived,
      });
    }

    const totalOverdueDeduction = Object.values(overdueDeductions).reduce((sum, value) => sum + Number(value ?? 0), 0);
    return NextResponse.json({
      success: true,
      count: users.length,
      totalAmount,
      totalBonusAmount,
      totalOverdueDeduction,
      isDecember: new Date(asOfDate).getMonth() === 11,
      samples,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message ?? String(err) }, { status: 500 });
  }
}
