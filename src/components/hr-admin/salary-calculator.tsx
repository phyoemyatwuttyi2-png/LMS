"use client";

import React, { useState, useEffect, useMemo } from "react";
import { calculateOvertime, getDailyRate, calculateSalaryLeaveFund, calculateAnnualBonus, computeRemainingAnnualLeaveForBonus, calculateAttendanceBonus } from "@/LeaveCalculator";

type LeaveBalanceRecord = {
  leaveType: string;
  allocatedDays: number;
  usedDays: number;
  remainingDays: number;
  carriedForward: number;
};

type Employee = {
  id: string;
  name: string | null;
  employeeId?: string | null;
  basicSalary?: number | null;
  role?: string | null;
  hasRecentLeave: boolean;
  recentLeaveDays: number;
  usedLeaveDaysLast3Months?: number;
  leaveDaysUsedThisMonth: number;
  monthlyAnnualEntitlement: number;
  monthlyCasualEntitlement: number;
  remainingAnnualLeave: number;
  remainingCasualLeave: number;
  leaveBalances?: LeaveBalanceRecord[];
  joinDate?: string | null;
  employmentType?: string | null;
};

type RowState = {
  basicSalary: number;
  lateDeduction: number;
  overdueDeduction: number;
  arrivalDeduction: number;
  departureDeduction: number;
  leaveDays: number;
  leaveDaysAnnual?: number;
  leaveDaysCasual?: number;
  leaveDaysUnpaid?: number;
  totalApprovedLeaveDays?: number;
  weekdayOvertimeHours: number;
  saturdayOvertimeHours: number;
  sundayOvertimeHours: number;
  publicHolidayOvertimeHours: number;
  approvedWeekdayOvertimeHours?: number;
  approvedSaturdayOvertimeHours?: number;
  approvedSundayOvertimeHours?: number;
  approvedHolidayOvertimeHours?: number;
  approvedOvertimeDerived?: boolean;
  annualBonus?: number;
  unleaveBonus?: number;
  incomeTax: number;
};

type SalarySummary = {
  hourlyRate: number;
  calculatedOvertimePay: number;
  appliedOvertimePay: number;
  attendanceBonus: number;
  annualBonus: number;
  totalSalary: number;
  replacementLeaveHours: number;
  isManagerial: boolean;
  ssbDeduction: number;
  leaveFundDeduction: number;
  incomeTax: number;
  excessLeaveDays: number;
  monthlyAnnualEntitlement: number;
  monthlyCasualEntitlement: number;
  monthlyLeaveEntitlement: number;
  remainingLeaveBalance: number;
  allowableLeaveThisMonth: number;
};

const ATTENDANCE_BONUS_AMOUNT = 300000;
const managerialRoles = ["MANAGER", "HR_HOD", "SUPER_ADMIN"];

export default function SalaryCalculator({
  employees,
  onTotalChange,
   startDate,
  endDate,
 }: {
  employees: Employee[];
  onTotalChange?: (
    total: number,
    samples: Array<{ id: string; name?: string | null; computedSalary: number }>,
    overrides?: Record<string, { incomeTax?: number; lateDeduction?: number; leaveDays?: number }>,
    totalOverdueDeduction?: number,
  ) => void;
  startDate?: string;
  endDate?: string;
}) {
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [recentlyUpdated, setRecentlyUpdated] = useState<Record<string, number>>({});
  const [lateFundByUser, setLateFundByUser] = useState<Record<string, number>>({});

  // Fetch late fund (deductionAmount) totals for displayed employees between startDate and endDate
  useEffect(() => {
    let mounted = true;
    async function loadLateFund() {
      if (!startDate || !endDate) return;
      const employeeIds = employees.map((e) => e.employeeId).filter(Boolean) as string[];
      const userIds = employees.map((e) => e.id).filter(Boolean) as string[];
      if (!employeeIds.length && !userIds.length) return;
      try {
        const employeeNames = employees.map((e) => String(e.name ?? "").trim()).filter(Boolean);
        const res = await fetch('/api/hr-admin/salary/late-fund', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ employeeIds, employeeNames, userIds, startDate, endDate }),
        });
        const json = await res.json();
        // eslint-disable-next-line no-console
        console.info('late-fund response', json);
        if (!res.ok || !json.ok) return;
        // support API shape: { map, totalsByUser, totalSum } or legacy map
        const map: Record<string, number> = json.data?.map ?? json.data ?? {};
        const totalsByUser: Record<string, number> | undefined = json.data?.totalsByUser;
        const totalSum: number | undefined = json.data?.totalSum;
        const arrivalMap: Record<string, number> = json.data?.arrivalDeductionMap ?? {};
        const departureMap: Record<string, number> = json.data?.departureDeductionMap ?? {};
        const arrivalTotalsByUser: Record<string, number> | undefined = json.data?.arrivalDeductionTotalsByUser;
        const departureTotalsByUser: Record<string, number> | undefined = json.data?.departureDeductionTotalsByUser;
        const leaveAdjustmentsByUser: Record<string, number> | undefined = json.data?.leaveAdjustmentsByUser;
        if (!mounted) return;
        const userLateFunds: Record<string, number> = {};
        if (totalsByUser) {
          Object.assign(userLateFunds, totalsByUser);
        } else {
          for (const emp of employees) {
            const id = emp.id;
            const arrivalValue = Number(arrivalTotalsByUser?.[id] ?? arrivalMap?.[id] ?? 0);
            const departureValue = Number(departureTotalsByUser?.[id] ?? departureMap?.[id] ?? 0);
            if (arrivalValue || departureValue) {
              userLateFunds[id] = arrivalValue + departureValue;
            }
          }
        }
        setLateFundByUser(userLateFunds);
        // Build a computed per-user late deduction total that always prefers
        // an explicit `totalsByUser` value, otherwise sums arrival+departure
        // deductions when available, and finally falls back to the legacy map.
        setRows((prev) => {
          const next = { ...prev };
          for (const emp of employees) {
            const id = emp.id;
            const dbSalary = typeof emp.basicSalary === 'number' ? emp.basicSalary : Number(emp.basicSalary) || 0;
            const existing = prev[id];

            const resolveDeduction = (source?: Record<string, number>): number => {
              if (!source) return 0;
              const tryUid = String(emp.id ?? "");
              const tryEmpId = emp.employeeId != null ? String(emp.employeeId) : "";
              const tryEmpIdNumeric = tryEmpId.replace(/[^0-9]/g, "");
              const tryName = String(emp.name ?? "").trim();
              const tryNameLower = tryName.toLowerCase();

              if (tryUid && Object.prototype.hasOwnProperty.call(source, tryUid)) {
                return Number(source[tryUid] ?? 0);
              }
              if (tryEmpId && Object.prototype.hasOwnProperty.call(source, tryEmpId)) {
                return Number(source[tryEmpId] ?? 0);
              }
              if (tryEmpIdNumeric && Object.prototype.hasOwnProperty.call(source, tryEmpIdNumeric)) {
                return Number(source[tryEmpIdNumeric] ?? 0);
              }

              if (tryName) {
                for (const key of Object.keys(source)) {
                  const normalizedKey = String(key).trim();
                  const normalizedLower = normalizedKey.toLowerCase();
                  if (
                    normalizedKey === tryName ||
                    normalizedLower === tryNameLower ||
                    normalizedLower.includes(tryNameLower) ||
                    tryNameLower.includes(normalizedLower)
                  ) {
                    return Number(source[key] ?? 0);
                  }
                }
              }

              return 0;
            };

            const hasUserTotal = totalsByUser && Object.prototype.hasOwnProperty.call(totalsByUser, id);
            const userTotal = hasUserTotal ? resolveDeduction(totalsByUser) : 0;
            let fetchedArrival = resolveDeduction(arrivalTotalsByUser) || resolveDeduction(arrivalMap);
            let fetchedDeparture = resolveDeduction(departureTotalsByUser) || resolveDeduction(departureMap);
            let fetched = hasUserTotal ? userTotal : 0;
            if (!hasUserTotal && (fetchedArrival || fetchedDeparture)) {
              fetched = fetchedArrival + fetchedDeparture;
            }
            if (!fetched) fetched = resolveDeduction(map);

            const additionalLeave = (leaveAdjustmentsByUser && leaveAdjustmentsByUser[id]) ? Number(leaveAdjustmentsByUser[id] ?? 0) : 0;

            if (!existing) {
              next[id] = {
                basicSalary: dbSalary,
                lateDeduction: fetched,
                overdueDeduction: 0,
                arrivalDeduction: fetchedArrival,
                departureDeduction: fetchedDeparture,
                leaveDays: (emp.leaveDaysUsedThisMonth ?? 0) + additionalLeave,
                leaveDaysUnpaid: 0,
                weekdayOvertimeHours: 0,
                saturdayOvertimeHours: 0,
                sundayOvertimeHours: 0,
                publicHolidayOvertimeHours: 0,
                incomeTax: 0,
              };
            } else {
              next[id] = { ...existing, lateDeduction: fetched, arrivalDeduction: fetchedArrival, departureDeduction: fetchedDeparture, leaveDays: (existing.leaveDays ?? (emp.leaveDaysUsedThisMonth ?? 0)) + additionalLeave };
            }
          }
          return next;
        });
          // expose raw fetched map and totals for debugging / visibility
          (window as any).__lateFundFetched = { map, totalsByUser, totalSum };
      } catch (err) {
        // ignore errors for now
      }
    }
    loadLateFund();
    return () => { mounted = false; };
  }, [employees, startDate, endDate]);

  useEffect(() => {
    let mounted = true;
    async function loadLeaveDays() {
      if (!startDate || !endDate || employees.length === 0) return;
      try {
        const res = await fetch('/api/hr-admin/salary/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            salaryPeriod: 'Custom',
            salaryPeriodStart: startDate,
            salaryPeriodEnd: endDate,
            targetUserIds: employees.map((employee) => employee.id),
          }),
        });
        const json = await res.json();
        if (!res.ok || !json?.samples) return;

        const leaveDaysById = new Map<string, { total: number; annual?: number; casual?: number; unpaid?: number; totalApprovedLeaveDays?: number; annualBonus?: number; unleaveBonus?: number; overdueDeduction?: number }>();
        for (const sample of json.samples) {
          if (!sample?.id) continue;
          const totalRaw = Number(sample.leaveDaysUsedThisMonth);
          const total = Number.isFinite(totalRaw) ? totalRaw : NaN;
          const annualRaw = Number(sample.leaveDaysUsedAnnualThisMonth);
          const casualRaw = Number(sample.leaveDaysUsedCasualThisMonth);
          const annual = Number.isFinite(annualRaw) ? annualRaw : undefined;
          const casual = Number.isFinite(casualRaw) ? casualRaw : undefined;
          if (!Number.isFinite(total) && annual === undefined && casual === undefined && sample.overdueDeduction == null) continue;
          const rec: { total: number; annual?: number; casual?: number; unpaid?: number; totalApprovedLeaveDays?: number; annualBonus?: number; unleaveBonus?: number; overdueDeduction?: number } = {
            total: Number.isFinite(total) ? total : (annual ?? 0) + (casual ?? 0) + (Number(sample.leaveDaysUsedUnpaidThisMonth ?? 0)),
            annual,
            casual,
            unpaid: Number(sample.leaveDaysUsedUnpaidThisMonth ?? 0),
            totalApprovedLeaveDays: Number(sample.totalApprovedLeaveDays ?? NaN),
            annualBonus: Number(sample.annualBonus ?? 0) + Number(sample.unleaveBonus ?? 0),
            unleaveBonus: Number(sample.unleaveBonus ?? 0),
            overdueDeduction: Number(sample.overdueDeduction ?? 0),
          };
          // Attach approved overtime hours if present
          (rec as any).approvedWeekdayOvertimeHours = Number(sample.approvedWeekdayOvertimeHours ?? 0);
          (rec as any).approvedSaturdayOvertimeHours = Number(sample.approvedSaturdayOvertimeHours ?? 0);
          (rec as any).approvedSundayOvertimeHours = Number(sample.approvedSundayOvertimeHours ?? 0);
          (rec as any).approvedHolidayOvertimeHours = Number(sample.approvedHolidayOvertimeHours ?? 0);
          (rec as any).approvedOvertimeDerived = Boolean(sample.approvedOvertimeDerived ?? false);
          leaveDaysById.set(sample.id, rec);
        }

        if (!mounted) return;
        setRows((currentRows) => {
          const nextRows = { ...currentRows };
          for (const employee of employees) {
            const leaveRec = leaveDaysById.get(employee.id);
            const dbSalary = typeof employee.basicSalary === 'number' ? employee.basicSalary : Number(employee.basicSalary) || 0;
            const currentRow = getRow(employee.id, dbSalary, employee, currentRows);
            if (leaveRec === undefined) {
              nextRows[employee.id] = {
                ...currentRow,
                overdueDeduction: currentRow.overdueDeduction ?? 0,
              };
              continue;
            }
            nextRows[employee.id] = {
              ...currentRow,
              leaveDays: leaveRec.total,
              leaveDaysAnnual: leaveRec.annual,
              leaveDaysCasual: leaveRec.casual,
              leaveDaysUnpaid: leaveRec.unpaid,
              totalApprovedLeaveDays: Number.isFinite(leaveRec.totalApprovedLeaveDays ?? NaN) ? leaveRec.totalApprovedLeaveDays : leaveRec.total,
              weekdayOvertimeHours: (leaveRec as any).approvedWeekdayOvertimeHours ?? currentRow.weekdayOvertimeHours,
              saturdayOvertimeHours: (leaveRec as any).approvedSaturdayOvertimeHours ?? currentRow.saturdayOvertimeHours,
              sundayOvertimeHours: (leaveRec as any).approvedSundayOvertimeHours ?? currentRow.sundayOvertimeHours,
              publicHolidayOvertimeHours: (leaveRec as any).approvedHolidayOvertimeHours ?? currentRow.publicHolidayOvertimeHours,
              approvedWeekdayOvertimeHours: (leaveRec as any).approvedWeekdayOvertimeHours ?? 0,
              approvedSaturdayOvertimeHours: (leaveRec as any).approvedSaturdayOvertimeHours ?? 0,
              approvedSundayOvertimeHours: (leaveRec as any).approvedSundayOvertimeHours ?? 0,
              approvedHolidayOvertimeHours: (leaveRec as any).approvedHolidayOvertimeHours ?? 0,
              approvedOvertimeDerived: Boolean((leaveRec as any).approvedOvertimeDerived),
              annualBonus: Number.isFinite((leaveRec as any).annualBonus) ? (leaveRec as any).annualBonus : 0,
              unleaveBonus: Number.isFinite((leaveRec as any).unleaveBonus) ? (leaveRec as any).unleaveBonus : 0,
              overdueDeduction: Number(leaveRec.overdueDeduction ?? currentRow.overdueDeduction ?? 0),
            };
          }
          return nextRows;
        });
        // mark all loaded samples as updated briefly
        const now = Date.now();
        setRecentlyUpdated((prev) => {
          const next: Record<string, number> = { ...(prev || {}) };
          for (const sample of json.samples) {
            if (sample?.id) next[sample.id] = now;
          }
          return next;
        });
      } catch (err) {
        // ignore errors for now
      }
    }
    loadLeaveDays();
    // Allow other components (e.g., HR approval) to trigger a refresh after approving overtime
    const loadSingleUser = async (userId: string) => {
      try {
        const res = await fetch('/api/hr-admin/salary/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ salaryPeriod: 'Custom', salaryPeriodStart: startDate, salaryPeriodEnd: endDate, targetUserIds: [userId] }),
        });
        const json = await res.json();
        if (!res.ok || !json?.samples) return;
        const sample = json.samples[0];
        if (!sample?.id) return;
        const leaveRec = {
          total: Number(sample.leaveDaysUsedThisMonth ?? 0),
          annual: Number(sample.leaveDaysUsedAnnualThisMonth ?? 0) || undefined,
          casual: Number(sample.leaveDaysUsedCasualThisMonth ?? 0) || undefined,
          unpaid: Number(sample.leaveDaysUsedUnpaidThisMonth ?? 0) || undefined,
          totalApprovedLeaveDays: Number(sample.totalApprovedLeaveDays ?? NaN),
          approvedWeekdayOvertimeHours: Number(sample.approvedWeekdayOvertimeHours ?? 0),
          approvedSaturdayOvertimeHours: Number(sample.approvedSaturdayOvertimeHours ?? 0),
          approvedSundayOvertimeHours: Number(sample.approvedSundayOvertimeHours ?? 0),
          approvedHolidayOvertimeHours: Number(sample.approvedHolidayOvertimeHours ?? 0),
          approvedOvertimeDerived: Boolean(sample.approvedOvertimeDerived ?? false),
          overdueDeduction: Number(sample.overdueDeduction ?? 0),
        } as any;
        leaveRec.annualBonus = Number(sample.annualBonus ?? 0) + Number(sample.unleaveBonus ?? 0);
        leaveRec.unleaveBonus = Number(sample.unleaveBonus ?? 0);
        if (!mounted) return;
        setRows((currentRows) => {
          const nextRows = { ...currentRows };
          const employee = employees.find((e) => e.id === sample.id);
          if (!employee) return currentRows;
          const dbSalary = typeof employee.basicSalary === 'number' ? employee.basicSalary : Number(employee.basicSalary) || 0;
          const currentRow = getRow(employee.id, dbSalary, employee, currentRows);
          nextRows[employee.id] = {
            ...currentRow,
            leaveDays: leaveRec.total,
            leaveDaysAnnual: leaveRec.annual,
            leaveDaysCasual: leaveRec.casual,
            leaveDaysUnpaid: leaveRec.unpaid,
            weekdayOvertimeHours: leaveRec.approvedWeekdayOvertimeHours ?? currentRow.weekdayOvertimeHours,
            saturdayOvertimeHours: leaveRec.approvedSaturdayOvertimeHours ?? currentRow.saturdayOvertimeHours,
            sundayOvertimeHours: leaveRec.approvedSundayOvertimeHours ?? currentRow.sundayOvertimeHours,
            publicHolidayOvertimeHours: leaveRec.approvedHolidayOvertimeHours ?? currentRow.publicHolidayOvertimeHours,
            approvedWeekdayOvertimeHours: leaveRec.approvedWeekdayOvertimeHours ?? 0,
            approvedSaturdayOvertimeHours: leaveRec.approvedSaturdayOvertimeHours ?? 0,
            approvedSundayOvertimeHours: leaveRec.approvedSundayOvertimeHours ?? 0,
            approvedHolidayOvertimeHours: leaveRec.approvedHolidayOvertimeHours ?? 0,
            approvedOvertimeDerived: leaveRec.approvedOvertimeDerived ?? false,
            annualBonus: Number.isFinite(leaveRec.annualBonus ?? NaN) ? leaveRec.annualBonus ?? 0 : 0,
            unleaveBonus: Number.isFinite(leaveRec.unleaveBonus ?? NaN) ? leaveRec.unleaveBonus ?? 0 : 0,
            overdueDeduction: Number(sample.overdueDeduction ?? currentRow.overdueDeduction ?? 0),
          };
          return nextRows;
        });
        // mark this user as updated for a short time
        setRecentlyUpdated((prev) => ({ ...(prev || {}), [sample.id]: Date.now() }));
      } catch (err) {
        // ignore
      }
    };

    const onRefresh = (ev: any) => {
      const detail = ev && ev.detail ? ev.detail : null;
      if (detail && detail.userId) {
        loadSingleUser(detail.userId);
      } else {
        loadLeaveDays();
      }
    };
    window.addEventListener('salary-preview-refresh', onRefresh as any);
    return () => { mounted = false; window.removeEventListener('salary-preview-refresh', onRefresh as any); };
  }, [employees, startDate, endDate]);

  function getRow(id: string, dbSalary: number, employee: Employee, currentState?: Record<string, RowState>): RowState {
    const source = currentState ?? rows;
    return source[id] ?? {
      basicSalary: dbSalary,
      lateDeduction: 0,
      overdueDeduction: 0,
      arrivalDeduction: 0,
      departureDeduction: 0,
      leaveDays: employee.leaveDaysUsedThisMonth ?? 0,
      leaveDaysUnpaid: 0,
      weekdayOvertimeHours: 0,
      saturdayOvertimeHours: 0,
      sundayOvertimeHours: 0,
      publicHolidayOvertimeHours: 0,
      incomeTax: 0,
    };
  }

  function setField<K extends keyof RowState>(id: string, dbSalary: number, employee: Employee, field: K, value: RowState[K]) {
    setRows((currentRows) => {
      const existing = getRow(id, dbSalary, employee);
      const otFieldNames = ["weekdayOvertimeHours", "saturdayOvertimeHours", "sundayOvertimeHours", "publicHolidayOvertimeHours"] as const;
      if (otFieldNames.includes(field as any)) {
        return currentRows;
      }

      return {
        ...currentRows,
        [id]: {
          ...existing,
          [field]: value,
        },
      };
    });
  }

  function computeSummary(row: RowState, employee: Employee): SalarySummary {
    const effectiveLateDeduction = lateFundByUser[employee.id] ?? row.lateDeduction;
    const effectiveOverdueDeduction = row.overdueDeduction ?? 0;
    const hourlyRate = getDailyRate(row.basicSalary) / 8;

    const weekdayOvertime = calculateOvertime(row.basicSalary, row.weekdayOvertimeHours, 30, {
      dayType: "WEEKDAY",
      role: employee.role ?? undefined,
    });
    const saturdayOvertime = calculateOvertime(row.basicSalary, row.saturdayOvertimeHours, 30, {
      dayType: "SATURDAY",
      role: employee.role ?? undefined,
    });
    const sundayOvertime = calculateOvertime(row.basicSalary, row.sundayOvertimeHours, 30, {
      dayType: "SUNDAY",
      role: employee.role ?? undefined,
    });
    const publicHolidayOvertime = calculateOvertime(row.basicSalary, row.publicHolidayOvertimeHours, 30, {
      dayType: "PUBLIC_HOLIDAY",
      role: employee.role ?? undefined,
    });

    const calculatedOvertimePay =
      weekdayOvertime.overtimePay +
      saturdayOvertime.overtimePay +
      sundayOvertime.overtimePay +
      publicHolidayOvertime.overtimePay;

    const isManagerial = employee.role ? managerialRoles.includes(employee.role) : false;
    const appliedOvertimePay = isManagerial ? 0 : calculatedOvertimePay;

    const replacementLeaveHours = isManagerial
      ? weekdayOvertime.replacementLeaveHours + saturdayOvertime.replacementLeaveHours + sundayOvertime.replacementLeaveHours + publicHolidayOvertime.replacementLeaveHours
      : 0;

    const ssbDeduction = Math.max(0, row.basicSalary * 0.02);
    const monthlyAnnualEntitlement = Math.max(0, employee.monthlyAnnualEntitlement ?? 0);
    const monthlyCasualEntitlement = Math.max(0, employee.monthlyCasualEntitlement ?? 0);
    const balanceAnnual = employee.leaveBalances
      ? employee.leaveBalances
          .filter((b) => b.leaveType === "ANNUAL")
          .reduce((sum, item) => sum + Math.max(0, (item.allocatedDays ?? 0) + (item.carriedForward ?? 0) - (item.usedDays ?? 0)), 0)
      : 0;
    const balanceCasual = employee.leaveBalances
      ? employee.leaveBalances
          .filter((b) => b.leaveType === "CASUAL")
          .reduce((sum, item) => sum + Math.max(0, (item.allocatedDays ?? 0) + (item.carriedForward ?? 0) - (item.usedDays ?? 0)), 0)
      : 0;

    const actualRemainingAnnualLeave = Math.max(0, employee.remainingAnnualLeave ?? balanceAnnual, balanceAnnual);
    const actualRemainingCasualLeave = Math.max(0, employee.remainingCasualLeave ?? balanceCasual, balanceCasual);

    const leaveFundResult = calculateSalaryLeaveFund({
      basicSalary: row.basicSalary,
      monthlyAnnualEntitlement,
      monthlyCasualEntitlement,
      remainingAnnualLeave: actualRemainingAnnualLeave,
      remainingCasualLeave: actualRemainingCasualLeave,
      leaveDaysUsedThisMonth: row.leaveDays,
      leaveDaysUsedAnnualThisMonth: row.leaveDaysAnnual,
      leaveDaysUsedCasualThisMonth: row.leaveDaysCasual,
      leaveDaysUsedUnpaidThisMonth: row.leaveDaysUnpaid ?? 0,
    });

    const allowableLeaveThisMonth = leaveFundResult.allowableLeaveThisMonth;
    const excessLeaveDays = leaveFundResult.excessLeaveDays;
    const leaveFundDeduction = leaveFundResult.leaveFundDeduction;
    const totalMonthlyEntitlement = leaveFundResult.totalMonthlyEntitlement;
    const remainingLeaveBalance = leaveFundResult.remainingLeaveBalance;
    const incomeTax = Math.max(0, row.incomeTax);

    const attendanceBonus = row.leaveDays > 0 ? 0 : calculateAttendanceBonus(employee.usedLeaveDaysLast3Months ?? 0);
    const remainingAnnualLeave = computeRemainingAnnualLeaveForBonus(employee.leaveBalances ?? []);
    const bonusDate = startDate ? new Date(startDate) : endDate ? new Date(endDate) : new Date();
    const annualBonusResult = employee.joinDate
      ? calculateAnnualBonus({
          basicSalary: row.basicSalary,
          joinDate: new Date(employee.joinDate),
          unusedLeaveDays: remainingAnnualLeave,
          asOfDate: bonusDate,
          employmentType: employee.employmentType ?? "Permanent",
          usedLeaveDaysLast3Months: 0,
        })
      : { isEligibleMonth: false, hasFullBonus: false, annualBonus: 0, unleaveBonus: 0, totalBonus: 0 };
    const annualBonus = Number.isFinite(row.annualBonus ?? NaN)
      ? row.annualBonus ?? 0
      : annualBonusResult.totalBonus;

    const totalSalary = Math.max(
      0,
      row.basicSalary + appliedOvertimePay + attendanceBonus + annualBonus - ssbDeduction - effectiveLateDeduction - leaveFundDeduction - effectiveOverdueDeduction - incomeTax
    );

    return {
      hourlyRate,
      calculatedOvertimePay,
      appliedOvertimePay,
      attendanceBonus,
      annualBonus,
      totalSalary,
      replacementLeaveHours,
      isManagerial,
      ssbDeduction,
      leaveFundDeduction,
      incomeTax,
      excessLeaveDays,
      monthlyAnnualEntitlement,
      monthlyCasualEntitlement,
      monthlyLeaveEntitlement: totalMonthlyEntitlement,
      remainingLeaveBalance,
      allowableLeaveThisMonth,
    };
  }

  // compute aggregate total and samples for parent use (memoized to avoid expensive recalculation)
  const summaries = useMemo(() => {
    return employees.map((employee) => {
      const dbSalary = typeof employee.basicSalary === "number" ? employee.basicSalary : Number(employee.basicSalary) || 0;
      const row = getRow(employee.id, dbSalary, employee);
      const summary = computeSummary(row, employee);
      return { employee, summary };
    });
    // rows and lateFundByUser affect computation via getRow/computeSummary
  }, [employees, rows, lateFundByUser, startDate, endDate]);

  const totalPayroll = useMemo(() => summaries.reduce((s, it) => s + (it.summary?.totalSalary ?? 0), 0), [summaries]);
  const samples = useMemo(() =>
    summaries.slice(0, 5).map((it) => {
      const emp = it.employee;
      const id = emp.id;
      const dbSalary = typeof emp.basicSalary === 'number' ? emp.basicSalary : Number(emp.basicSalary) || 0;
      const row = getRow(id, dbSalary, emp);
      const s = it.summary;
      return {
        id,
        name: emp.name,
        employeeId: emp.employeeId ?? null,
        basicSalary: dbSalary,
        ssbDeduction: s.ssbDeduction ?? 0,
        lateDeduction: row.lateDeduction ?? 0,
        leaveFundDeduction: s.leaveFundDeduction ?? 0,
        overdueDeduction: row.overdueDeduction ?? 0,
        attendanceBonus: s.attendanceBonus ?? 0,
        annualBonus: s.annualBonus ?? 0,
        unleaveBonus: s.annualBonus ? 0 : 0,
        overtimeBonus: s.appliedOvertimePay ?? 0,
        incomeTax: s.incomeTax ?? 0,
        computedSalary: s.totalSalary ?? 0,
      };
    }),
    [summaries]
  );
  const totalOverdueDeduction = useMemo(() => summaries.reduce((sum, it) => sum + (getRow(it.employee.id, typeof it.employee.basicSalary === "number" ? it.employee.basicSalary : Number(it.employee.basicSalary) || 0, it.employee).overdueDeduction ?? 0), 0), [summaries]);

  // Build overrides map for HR adjustments (incomeTax, lateDeduction)
  const overrides: Record<string, { incomeTax?: number; lateDeduction?: number; leaveDays?: number }> = {};
  for (const it of summaries) {
    const id = it.employee.id;
    const dbSalary = typeof it.employee.basicSalary === "number" ? it.employee.basicSalary : Number(it.employee.basicSalary) || 0;
    const row = getRow(id, dbSalary, it.employee);
    overrides[id] = { incomeTax: Math.max(0, row.incomeTax), lateDeduction: Math.max(0, row.lateDeduction), leaveDays: Math.max(0, row.leaveDays) };
  }

  useEffect(() => {
    if (onTotalChange) onTotalChange(totalPayroll, samples, overrides, totalOverdueDeduction);
  }, [totalPayroll, samples, overrides, totalOverdueDeduction]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border bg-slate-50 p-3">
        <div className="text-sm text-slate-600">Estimated total payroll</div>
        <div className="text-2xl font-semibold text-emerald-700">{totalPayroll.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
      </div>
      <div className="grid gap-5">
        {employees?.map((employee) => {
          const dbSalary =
            typeof employee.basicSalary === "number"
              ? employee.basicSalary
              : Number(employee.basicSalary) || 0;
          const row = getRow(employee.id, dbSalary, employee);
          const summary = computeSummary(row, employee);

          return (
            <div key={employee.id} className="relative rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              {recentlyUpdated[employee.id] && Date.now() - recentlyUpdated[employee.id] < 4000 ? (
                <div className="absolute right-4 top-4 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 shadow">Updated</div>
              ) : null}
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="text-lg font-semibold text-slate-900">{employee.name ?? "-"}</div>
                  <div className="text-sm text-slate-500">{employee.role ?? "Employee"}</div>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                    <div className="text-slate-500">Basic Salary</div>
                    <div className="font-semibold text-slate-900">{dbSalary.toLocaleString()}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                    <div className="text-slate-500">SSB</div>
                    <div className="font-semibold text-slate-900">{summary.ssbDeduction.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                  </div>
                              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                                <div className="text-slate-500">Leave Fine</div>
                                <div className="font-semibold text-rose-600">{summary.leaveFundDeduction.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                              </div>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr] mt-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <label htmlFor={`leave-days-${employee.id}`} className="text-xs uppercase tracking-[0.25em] text-slate-500">Unpaid Leave Days</label>
                    <input
                      id={`leave-days-${employee.id}`}
                      type="number"
                      min={0}
                      step={0.5}
                      value={row.leaveDaysUnpaid ?? 0}
                      disabled
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600"
                    />
                    <div className="mt-2 text-xs text-slate-400">Computed from approved unpaid leave history; manual override disabled.</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <label htmlFor={`leave-days-total-${employee.id}`} className="text-xs uppercase tracking-[0.25em] text-slate-500">Total Approved Leave Days</label>
                    <input
                      id={`leave-days-total-${employee.id}`}
                      type="number"
                      min={0}
                      step={0.5}
                      value={row.totalApprovedLeaveDays ?? row.leaveDays}
                      disabled
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600"
                    />
                    <div className="mt-2 text-xs text-slate-400">Includes all approved leave history within the selected period.</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-center gap-2">
                      <div className="text-xs uppercase tracking-[0.25em] text-slate-500">Working Day OT</div>
                      {(row.approvedWeekdayOvertimeHours && row.approvedWeekdayOvertimeHours > 0) ? (
                        <div className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">Auto</div>
                      ) : null}
                    </div>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={(row.approvedWeekdayOvertimeHours ?? 0) as any}
                      disabled
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600"
                    />
                    {row.approvedWeekdayOvertimeHours && row.approvedWeekdayOvertimeHours > 0 ? (
                      <div className="mt-2 text-xs text-slate-400">Auto-populated from HR-approved overtime; manual edit disabled.</div>
                    ) : null}
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-center gap-2">
                      <div className="text-xs uppercase tracking-[0.25em] text-slate-500">Saturday OT</div>
                      {(row.approvedSaturdayOvertimeHours && row.approvedSaturdayOvertimeHours > 0) ? (
                        <div className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">Auto</div>
                      ) : null}
                    </div>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={(row.approvedSaturdayOvertimeHours ?? 0) as any}
                      disabled
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600"
                    />
                    {row.approvedSaturdayOvertimeHours && row.approvedSaturdayOvertimeHours > 0 ? (
                      <div className="mt-2 text-xs text-slate-400">Auto-populated from HR-approved overtime; manual edit disabled.</div>
                    ) : null}
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-center gap-2">
                      <div className="text-xs uppercase tracking-[0.25em] text-slate-500">Sunday OT</div>
                      {(row.approvedSundayOvertimeHours && row.approvedSundayOvertimeHours > 0) ? (
                        <div className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">Auto</div>
                      ) : null}
                    </div>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={(row.approvedSundayOvertimeHours ?? 0) as any}
                      disabled
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600"
                    />
                    {row.approvedSundayOvertimeHours && row.approvedSundayOvertimeHours > 0 ? (
                      <div className="mt-2 text-xs text-slate-400">Auto-populated from HR-approved overtime; manual edit disabled.</div>
                    ) : null}
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-center gap-2">
                      <div className="text-xs uppercase tracking-[0.25em] text-slate-500">Holiday OT</div>
                      {(row.approvedHolidayOvertimeHours && row.approvedHolidayOvertimeHours > 0) ? (
                        <div className="inline-flex items-center rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">Auto</div>
                      ) : null}
                    </div>
                    <input
                      type="number"
                      min={0}
                      step={0.5}
                      value={(row.approvedHolidayOvertimeHours ?? 0) as any}
                      disabled
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-600"
                    />
                    {row.approvedHolidayOvertimeHours && row.approvedHolidayOvertimeHours > 0 ? (
                      <div className="mt-2 text-xs text-slate-400">Auto-populated from HR-approved overtime; manual edit disabled.</div>
                    ) : null}
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <div className="text-xs uppercase tracking-[0.25em] text-slate-500">LATE FINE</div>
                    <div className="mt-2 text-lg font-semibold text-slate-900">{Number(lateFundByUser[employee.id] ?? row.lateDeduction ?? 0).toLocaleString()}</div>
                    <div className="mt-3 text-xs text-slate-400">Total deduction from attendance records between selected Start/End dates.</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <div className="text-xs uppercase tracking-[0.25em] text-slate-500">Task Overdue Deduction</div>
                    <div className="mt-2 text-lg font-semibold text-rose-600">{Number(row.overdueDeduction ?? 0).toLocaleString()}</div>
                    <div className="mt-3 text-xs text-slate-400">Deduction of 10,000 MMK for each overdue task during the selected period.</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4 sm:col-span-2">
                    <div className="text-xs uppercase tracking-[0.25em] text-slate-500">Income Tax</div>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={row.incomeTax}
                      onChange={(ev) => setField(employee.id, dbSalary, employee, "incomeTax", Number(ev.target.value))}
                      className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-3">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="text-xs uppercase tracking-[0.25em] text-slate-500">Total OT Pay</div>
                    <div className="mt-2 text-lg font-semibold text-slate-900">{summary.appliedOvertimePay.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="text-xs uppercase tracking-[0.25em] text-slate-500">Attendance Bonus</div>
                    <div className="mt-2 text-lg font-semibold text-slate-900">{summary.attendanceBonus.toLocaleString()}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="text-xs uppercase tracking-[0.25em] text-slate-500">Annual Bonus</div>
                    <div className="mt-2 text-lg font-semibold text-slate-900">{summary.annualBonus.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="text-xs uppercase tracking-[0.25em] text-slate-500">Income Tax</div>
                    <div className="mt-2 text-lg font-semibold text-slate-900">{summary.incomeTax.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-emerald-50 p-4">
                    <div className="text-xs uppercase tracking-[0.25em] text-slate-500">Total Salary</div>
                    <div className="mt-2 text-2xl font-semibold text-emerald-700">{summary.totalSalary.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                  </div>
                </div>
              </div>

              

              

              <div className="mt-4 grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 sm:grid-cols-2">
                <div>
                  <div className="font-semibold text-slate-900">Monthly Annual Entitlement</div>
                  <div>{summary.monthlyAnnualEntitlement.toFixed(2)} days</div>
                </div>
                <div>
                  <div className="font-semibold text-slate-900">Monthly Casual Entitlement</div>
                  <div>{summary.monthlyCasualEntitlement.toFixed(2)} days</div>
                </div>
                <div>
                  <div className="font-semibold text-slate-900">Allowed This Month</div>
                  <div>{summary.allowableLeaveThisMonth.toFixed(2)} days</div>
                </div>
                <div>
                  <div className="font-semibold text-slate-900">Unpaid Leave Used</div>
                  <div>{(row.leaveDaysUnpaid ?? 0).toFixed(1)} days</div>
                </div>
                <div className="sm:col-span-2">
                  <div className="font-semibold text-slate-900">Remaining Balance</div>
                  <div>{summary.remainingLeaveBalance.toFixed(2)} days</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-slate-500">
        Total Salary = Basic Salary + Total Overtime Pay + Attendance Bonus + Annual Bonus - Late Fund - Leave Fund - SSB - Income Tax
      </p>
    </div>
  );
}
