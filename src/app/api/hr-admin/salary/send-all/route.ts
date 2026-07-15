import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrUser } from "@/lib/session";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import sendEmail from "@/lib/mailer";
import {
  getDailyRate,
  calculateNetSalary,
  calculateAnnualBonus,
  calculateSalaryLeaveFund,
  computeRemainingAnnualLeaveForBonus,
  calculateLeaveEntitlements,
  calculateOvertime,
  calculateLateFund,
  calculateAttendanceBonus,
} from "@/LeaveCalculator";
import { getMonthlyAttendanceSummary } from '@/lib/attendance-summary';
import { getTaskOverdueDeductionsByUser } from "@/lib/task-overdue-deduction";
import { countCarryoverDays, calculateBusinessDaysInPeriod, isHoliday } from "@/lib/leaveUtils";
import { collectSalaryNotificationRecipients } from "@/lib/salaryNotifications";
import { resolveSalaryTargetUsers } from "@/lib/salary-send-targets";
import { resolveSalaryDateRange } from "@/lib/salary-date-range";
import { summarizeOvertimeSchedulesByDayType, computeApprovedOvertimeBySchedule } from "@/lib/overtime-breakdown";
import { calculateAttendanceDeductionTotal } from "@/lib/attendanceDeduction";

export async function POST(req: NextRequest) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  }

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
        department: {
          select: { headId: true },
        },
        leaveBalances: {
          select: { leaveType: true, allocatedDays: true, usedDays: true, remainingDays: true, carriedForward: true },
        },
      },
    });

    const overdueDeductions = await getTaskOverdueDeductionsByUser(users.map((user) => user.id), monthStart, monthEnd);

    type SalaryNotificationResult = {
      userId: string;
      recipientId: string;
      kind: "employee" | "manager" | "super_admin";
      success: boolean;
      error?: string;
    };

    const results: SalaryNotificationResult[] = [];
    const individualMessages: Array<{
      user: typeof users[number];
      bonusResult: ReturnType<typeof calculateAnnualBonus>;
      leaveFundResult: ReturnType<typeof calculateSalaryLeaveFund>;
      attendanceBonus: number;
      ssbDeduction: number;
      netSalary: number;
      overtimeBonus: number;
      lateFund: number;
      incomeTax: number;
      salaryRecordId: string;
    }> = [];

    const superAdminRecipients = await prisma.user.findMany({
      where: { role: "SUPER_ADMIN", isActive: true },
      select: { id: true, name: true, email: true, role: true },
    });

    for (const u of users) {
      try {
        const basic = Number(u.basicSalary ?? 0);
        const daily = getDailyRate(basic);

        const joinDate = u.joinDate ? new Date(u.joinDate) : null;
        const bonusAnnualLeave = computeRemainingAnnualLeaveForBonus(u.leaveBalances);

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

        const usedLeaveDaysLast3Months = Number(leaveAgg._sum.totalDays ?? 0);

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

        // Compute leave days used this month from approved leaveRequest history overlapping the month
        let leaveDaysUsedThisMonth = 0;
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
        let leaveDaysUsedAnnualThisMonth = 0;
        let leaveDaysUsedCasualThisMonth = 0;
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
        // Do not fallback to cumulative leaveBalances.usedDays here.
        // If there are no approved leave requests overlapping the salary period,
        // leaveDaysUsedThisMonth stays at 0 so no leave fund deduction occurs.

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

        // Apply any HR-provided overrides for this user (incomeTax, manual late deduction)
        const hrOverrideForUser = (overrides && (overrides[u.id] || overrides[u.employeeId || ""])) || {};
        const incomeTaxFromHr = Number(hrOverrideForUser?.incomeTax ?? 0);
        const manualLateDeduction = Number(hrOverrideForUser?.lateDeduction ?? 0);

        // Ensure income tax is non-zero: use HR override if provided, otherwise fallback to 5% of basic (min 1)
        const computedIncomeTax = incomeTaxFromHr > 0 ? incomeTaxFromHr : Math.max(1, Math.round(basic * 0.05));
        const totalBonusAmount = attendanceBonus + bonusResult.totalBonus;

        // Determine month string for attendance summary (YYYY-MM)
        const monthString = salaryMonth ?? `${asOfDate.getFullYear()}-${String(asOfDate.getMonth() + 1).padStart(2, '0')}`;
        const attendanceOtHours = 0;

        // Also include approved overtime schedules from prisma for the month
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

        let totalApprovedWeekday = 0;
        let totalApprovedSaturday = 0;
        let totalApprovedSunday = 0;
        let totalApprovedHoliday = 0;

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
          }
        }

        const scheduleOtHours = totalApprovedWeekday + totalApprovedSaturday + totalApprovedSunday + totalApprovedHoliday;

        const overtimeHours = attendanceOtHours + scheduleOtHours;
        const overtimeResult = calculateOvertime(basic, overtimeHours, 30, { role: u.role ?? undefined });
        const overtimeBonus = Number(overtimeResult.overtimePay ?? 0);

        const scheduleWeekdayHours = totalApprovedWeekday;
        const scheduleSaturdayHours = totalApprovedSaturday;
        const scheduleSundayHours = totalApprovedSunday;
        const scheduleHolidayHours = totalApprovedHoliday;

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

        const overdueDeduction = Number(overdueDeductions[u.id] ?? 0);
        const { netSalary } = calculateNetSalary({
          basicSalary: basic,
          bonus: totalBonusAmount,
          overtimeBonus,
          lateFund: manualLateDeduction || lateFund,
          leaveFund: leaveFundResult.leaveFundDeduction + overdueDeduction,
          ssbDeduction,
          incomeTax: computedIncomeTax,
        });

        const salaryRec = await prisma.salaryRecord.create({
          data: {
            userId: u.id,
            basicSalary: basic,
            unleaveDays: bonusAnnualLeave,
            dailySalary: daily,
            bonus: totalBonusAmount,
            overtimeBonus: overtimeBonus,
            totalSalary: netSalary,
            note: `Batch salary for ${salaryMonth ?? "(unspecified month)"}${bonusResult.isEligibleMonth ? " [Annual Bonus Month]" : ""}\nBasic Salary: ${basic.toFixed(2)}\nAttendance Bonus: ${attendanceBonus.toFixed(2)}\nAnnual Bonus: ${bonusResult.annualBonus.toFixed(2)}\nUnleave Bonus: ${bonusResult.unleaveBonus.toFixed(2)}\nOvertime Bonus: ${Number(overtimeBonus).toFixed(2)}\nLeave Fund: ${leaveFundResult.leaveFundDeduction.toFixed(2)}\nOverdue Task Deduction: ${overdueDeduction.toFixed(2)}\nLate Fund: ${Number(manualLateDeduction || lateFund).toFixed(2)}\nSSB: ${ssbDeduction.toFixed(2)}\nIncome Tax: ${Number(computedIncomeTax).toFixed(2)}\nTotal Approved Leave Days: ${totalApprovedLeaveDays.toFixed(2)}\nTotal Salary: ${netSalary.toFixed(2)}`,
          },
        });

        await createAuditLog({
          actorId: session.user.id,
          action: "CREATE",
          entityType: "SalaryRecord",
          entityId: salaryRec.id,
          details: `Created batch salary record for ${u.name ?? u.id} for ${salaryMonth ?? "current month"}. Leave Fund=${leaveFundResult.leaveFundDeduction.toFixed(2)}, SSB=${ssbDeduction.toFixed(2)}, incomeTax=${Number(incomeTaxFromHr).toFixed(2)}, totalSalary=${netSalary.toFixed(2)}`,
        });

        individualMessages.push({
          user: u,
          bonusResult,
          leaveFundResult,
          attendanceBonus,
          ssbDeduction,
          netSalary,
          overtimeBonus,
          lateFund: manualLateDeduction || lateFund,
          incomeTax: computedIncomeTax,
          salaryRecordId: salaryRec.id,
        });
        results.push({ userId: u.id, recipientId: u.id, kind: "employee", success: true });
      } catch (err: any) {
        results.push({ userId: u.id, recipientId: u.id, kind: "employee", success: false, error: String(err?.message ?? err) });
      }
    }

    const employeeNetTotal = individualMessages.reduce((sum, item) => sum + item.netSalary, 0);
    const previewSummary = [
      `Salary Batch Preview`,
      `Salary Period: ${salaryPeriod ?? "Monthly"}`,
      `Salary Month: ${salaryMonth ?? "(unspecified)"}`,
      `Employees targeted: ${users.length}`,
      `Estimated total payroll: ${employeeNetTotal.toFixed(2)}`,
    ];

    const formatSalaryDetails = (
      user: typeof users[number],
      bonusResult: ReturnType<typeof calculateAnnualBonus>,
      leaveFundResult: ReturnType<typeof calculateSalaryLeaveFund>,
      attendanceBonus: number,
      ssbDeduction: number,
      netSalary: number,
      recipientKind: "employee" | "manager",
      overtimeBonus: number = 0,
      lateFund: number = 0,
      incomeTax: number = 0,
    ) => {
      const lines = [
        `Salary Preview for ${salaryMonth ?? "Current Month"}`,
        recipientKind === "manager"
          ? `Salary details for ${user.name ?? "employee"} (${user.employeeId ?? "N/A"})`
          : `Your salary details for ${salaryMonth ?? "Current Month"}`,
        `Basic Salary: ${basicCurrency(user.basicSalary ?? 0)}`,
        `Attendance Bonus: ${basicCurrency(attendanceBonus)}`,
        `Overtime Bonus: ${basicCurrency(overtimeBonus)}`,
        `Leave Fund Deduction: ${basicCurrency(leaveFundResult.leaveFundDeduction)}`,
        `Late Fund: ${basicCurrency(lateFund)}`,
        `SSB Deduction: ${basicCurrency(ssbDeduction)}`,
        `Income Tax: ${basicCurrency(incomeTax)}`,
      ];

      if (bonusResult.isEligibleMonth) {
        lines.push(`--- Annual Bonus ---`);
        lines.push(`Annual Bonus: ${basicCurrency(bonusResult.annualBonus)}`);
        lines.push(`Unleave Bonus: ${basicCurrency(bonusResult.unleaveBonus)}`);
        lines.push(`Total Bonus: ${basicCurrency(bonusResult.totalBonus)}`);
      }

      lines.push(`Total Salary: ${basicCurrency(netSalary)}`);
      return lines.join("\n");
    };

    const basicCurrency = (value: number) => Number(value).toFixed(2);

    const notifyIndividual = async (
      recipient: { id: string; name?: string | null; email?: string | null; role?: string | null; kind: "employee" | "manager" },
      message: string,
      link?: string | null,
      userId?: string,
    ) => {
      try {
        await prisma.notification.create({
          data: {
            userId: recipient.id,
            title: `Salary details for ${salaryMonth ?? "Current Month"}`,
            message,
            link: link ?? null,
          },
        });

        if (recipient.email) {
          await sendEmail({
            to: recipient.email,
            subject: `Salary details for ${salaryMonth ?? "Current Month"}`,
            text: message,
          });
        }

        results.push({ userId: userId ?? recipient.id, recipientId: recipient.id, kind: recipient.kind, success: true });
      } catch (err: any) {
        results.push({ userId: userId ?? recipient.id, recipientId: recipient.id, kind: recipient.kind, success: false, error: String(err?.message ?? err) });
      }
    };

    for (const messageItem of individualMessages) {
      const manager = messageItem.user.department?.headId
        ? await prisma.user.findUnique({ where: { id: messageItem.user.department.headId }, select: { id: true, name: true, email: true, role: true } })
        : null;

      const recipients = collectSalaryNotificationRecipients(
        { id: messageItem.user.id, name: messageItem.user.name, email: messageItem.user.email, role: messageItem.user.role },
        manager,
      ).filter((recipient): recipient is { id: string; name?: string | null; email?: string | null; role?: string | null; kind: "employee" | "manager" } =>
        recipient.kind === "employee" || recipient.kind === "manager",
      );

      for (const recipient of recipients) {
        const link = recipient.kind === "manager" ? "/manager/team" : `/staff/salary/${messageItem.salaryRecordId}`;
        const details = formatSalaryDetails(
          messageItem.user,
          messageItem.bonusResult,
          messageItem.leaveFundResult,
          messageItem.attendanceBonus,
          messageItem.ssbDeduction,
          messageItem.netSalary,
          recipient.kind,
          messageItem.overtimeBonus,
          messageItem.lateFund,
          messageItem.incomeTax ?? 0,
        );
        await notifyIndividual(recipient, details, link, messageItem.user.id);
      }
    }

    for (const superAdmin of superAdminRecipients) {
      try {
        await prisma.notification.create({
          data: {
            userId: superAdmin.id,
            title: `Salary batch preview for ${salaryMonth ?? "Current Month"}`,
            message: previewSummary.join("\n"),
            link: "/super-admin/dashboard",
          },
        });

        if (superAdmin.email) {
          await sendEmail({
            to: superAdmin.email,
            subject: `Salary batch preview for ${salaryMonth ?? "Current Month"}`,
            text: previewSummary.join("\n"),
          });
        }

        results.push({ userId: superAdmin.id, recipientId: superAdmin.id, kind: "super_admin", success: true });
      } catch (err: any) {
        results.push({ userId: superAdmin.id, recipientId: superAdmin.id, kind: "super_admin", success: false, error: String(err?.message ?? err) });
      }
    }

    return NextResponse.json({ success: true, results, recipientCount: results.filter((item) => item.success).length });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message ?? String(err) }, { status: 500 });
  }
}
