import {
  calculateAnnualLeaveEntitlement,
  calculateCasualLeaveEntitlement,
  calculateBereavementLeaveEntitlement,
  calculateExaminationLeaveEntitlement,
  calculateMarriageLeaveEntitlement,
  calculateMedicalLeaveLimit,
  calculateExtendedMedicalLeaveLimit,
  calculateMaternityLeaveEntitlement,
  getApplicableLeaveTypes,
  isMaternityLeavePaid,
} from "@/lib/leaveEntitlements";

interface LeaveEntitlements {
  annualLeave: number;
  casualLeave: number;
  medicalLeave: number;
  unpaidMedicalLeave: number;
  marriageLeave: number;
  examinationLeave: number;
  maternityLeaveDays: number;
  maternityPaid: boolean;
  socialBereavementLeave: number;
}

export function calculateLeaveEntitlements(
  joinDate: Date,
  childbirthCount: number,
  employmentType = "Permanent"
): LeaveEntitlements {
  const applicableTypes = getApplicableLeaveTypes(employmentType);
  const isPermanent = applicableTypes.includes("ANNUAL");

  return {
    annualLeave: isPermanent ? calculateAnnualLeaveEntitlement(joinDate) : 0,
    casualLeave: isPermanent ? calculateCasualLeaveEntitlement(joinDate) : 0,
    medicalLeave: calculateMedicalLeaveLimit(),
    unpaidMedicalLeave: calculateExtendedMedicalLeaveLimit(),
    marriageLeave: calculateMarriageLeaveEntitlement(),
    examinationLeave: calculateExaminationLeaveEntitlement(),
    maternityLeaveDays: calculateMaternityLeaveEntitlement(),
    maternityPaid: isMaternityLeavePaid(childbirthCount),
    socialBereavementLeave: calculateBereavementLeaveEntitlement(),
  };
}

export function getDailyRate(basicSalary: number, daysInMonth = 30) {
  if (!Number.isFinite(basicSalary) || basicSalary <= 0) return 0;
  return basicSalary / daysInMonth;
}

type LeaveTaken = {
  annual?: number;
  medical?: number;
  examination?: number;
  casual?: number;
};

/**
 * Calculate monthly salary for employees with < 2 years of service.
 * Applies the formula provided:
 * Salary = Basic Salary
 *  - DailyRate * (AnnualLeaveEntitlement/12 - AnnualLeaveTaken)
 *  - DailyRate * (MedicalLeaveEntitlement - MedicalLeaveTaken)
 *  - DailyRate * (ExaminationLeaveEntitlement - ExaminationLeaveTaken)
 */
export function calculateMonthlySalary(
  basicSalary: number,
  joinDate: Date,
  leaveTaken: LeaveTaken = {},
  childbirthCount = 0,
  employmentType = "Permanent",
  asOfDate = new Date()
): number {
  const dailyRate = getDailyRate(basicSalary);

  const ent = calculateLeaveEntitlements(joinDate, childbirthCount, employmentType);

  // Annual entitlement prorated monthly for deduction comparison
  const annualMonthlyEntitlement = ent.annualLeave / 12;
  // Casual entitlement prorated monthly (user request: casual per month = casual per year / 12)
  const casualMonthlyEntitlement = ent.casualLeave / 12;

  const annualDeductionDays = Math.max(0, annualMonthlyEntitlement - (leaveTaken.annual ?? 0));
  const casualDeductionDays = Math.max(0, casualMonthlyEntitlement - (leaveTaken.casual ?? 0));
  const medicalDeductionDays = Math.max(0, ent.medicalLeave - (leaveTaken.medical ?? 0));
  const examDeductionDays = Math.max(0, ent.examinationLeave - (leaveTaken.examination ?? 0));

  const tenureYears = (asOfDate.getTime() - joinDate.getTime()) / (1000 * 60 * 60 * 24 * 365.25);

  if (tenureYears >= 2) {
    // For >=2 years, monthly salary rule does not apply here; return basicSalary
    return basicSalary;
  }

  const totalDeduction = dailyRate * (annualDeductionDays + casualDeductionDays + medicalDeductionDays + examDeductionDays);

  const salary = Math.max(0, basicSalary - totalDeduction);
  return salary;
}

/**
 * Calculate final month salary for employees with >= 2 years of service.
 * Salary = Basic Salary + (Unused Leave Days * Daily Rate)
 * Unused Leave Days = Total Leave Entitlement - Total Leave Taken
 */
export function calculateFinalMonthSalary(
  basicSalary: number,
  joinDate: Date,
  leaveTakenTotal: LeaveTaken = {},
  childbirthCount = 0,
  employmentType = "Permanent",
  asOfDate = new Date()
): number {
  const dailyRate = getDailyRate(basicSalary);

  const ent = calculateLeaveEntitlements(joinDate, childbirthCount, employmentType);

  const tenureYears = (asOfDate.getTime() - joinDate.getTime()) / (1000 * 60 * 60 * 24 * 365.25);

  if (tenureYears < 2) {
    // For <2 years, final month rule does not apply; return basicSalary
    return basicSalary;
  }

  const totalEntitlement = (ent.annualLeave || 0) + (ent.medicalLeave || 0) + (ent.examinationLeave || 0);
  const totalTaken = (leaveTakenTotal.annual ?? 0) + (leaveTakenTotal.medical ?? 0) + (leaveTakenTotal.examination ?? 0);

  const unused = Math.max(0, totalEntitlement - totalTaken);

  const salary = basicSalary + unused * dailyRate;
  return salary;
}

/**
 * Calculate overtime pay.
 * Formula: Overtime = (workedHours - 8) * (dailySalary / 8)
 * Where dailySalary = basicSalary / 30
 *
 * Returns 0 if workedHours <= 8 (no overtime).
 */
export type OvertimeResult = {
  overtimePay: number;
  replacementLeaveHours: number;
  overtimeHours: number;
  multiplier: number;
};

export function calculateOvertime(
  basicSalary: number,
  overtimeHoursInput: number,
  daysInMonth = 30,
  options?: { dayType?: "WEEKDAY" | "SATURDAY" | "SUNDAY" | "PUBLIC_HOLIDAY"; role?: string }
): OvertimeResult {
  if (!Number.isFinite(basicSalary) || basicSalary <= 0) return { overtimePay: 0, replacementLeaveHours: 0, overtimeHours: 0, multiplier: 1 };
  const dayType = options?.dayType ?? "WEEKDAY";
  const role = options?.role ?? null;

  const dailySalary = basicSalary / daysInMonth;
  const overtimeHours = Math.max(0, overtimeHoursInput);

  let multiplier = 1;
  if (dayType === "PUBLIC_HOLIDAY" || dayType === "SUNDAY") multiplier = 2;
  else if (dayType === "SATURDAY") multiplier = 1.5;

  // Manager level or higher are not eligible for overtime pay
  // HR Admin should receive overtime; HR Head (HR_HOD) and Manager should not
  const managerialRoles = ["MANAGER", "HR_HOD", "SUPER_ADMIN"];
  const isManagerial = role ? managerialRoles.includes(role) : false;

  if (isManagerial) {
    const replacementLeaveHours = overtimeHours * multiplier;
    return { overtimePay: 0, replacementLeaveHours, overtimeHours, multiplier };
  }

  const overtimePay = overtimeHours * (dailySalary / 8) * multiplier;
  return { overtimePay, replacementLeaveHours: 0, overtimeHours, multiplier };
}

/**
 * Calculate the final net salary.
 * Formula: Net Salary = Basic Salary + Overtime + Bonus - SSB - Late Fund - Leave Fund - Income Tax
 */
export function calculateNetSalary({
  basicSalary,
  overtime = 0,
  overtimeBonus = 0,
  bonus = 0,
  lateFund = 0,
  leaveFund = 0,
  ssbDeduction = 0,
  incomeTax = 0,
}: {
  basicSalary: number;
  overtime?: number;
  overtimeBonus?: number;
  bonus?: number;
  lateFund?: number;
  leaveFund?: number;
  ssbDeduction?: number;
  incomeTax?: number;
}): { netSalary: number } {
  const totalOvertime = Math.max(0, overtime + overtimeBonus);
  const netSalary = Math.max(
    0,
    basicSalary + totalOvertime + bonus - (lateFund ?? 0) - (leaveFund ?? 0) - (ssbDeduction ?? 0) - (incomeTax ?? 0),
  );
  return { netSalary };
}

/**
 * Returns true if the given date falls in December (the last month of the year).
 * This is the only month when the annual bonus is applied.
 */
export function isLastMonthOfYear(date: Date = new Date()): boolean {
  return date.getMonth() === 11; // 0-indexed: 11 = December
}

/**
 * Calculate the unleave (unused-leave) bonus.
 * Formula: unusedLeaveDays × dailyRate
 *
 * NOTE: Maternity leave must be excluded from `unusedLeaveDays` before calling
 * this function.
 *
 * @param basicSalary   Monthly basic salary
 * @param unusedLeaveDays  Total unused eligible leave days (maternity excluded)
 * @param daysInMonth   Working-day divisor for the daily rate (default 30)
 */
export function calculateUnleaveBonus(
  basicSalary: number,
  unusedLeaveDays: number,
  daysInMonth = 30
): number {
  if (!Number.isFinite(basicSalary) || basicSalary <= 0) return 0;
  const safeDays = Number.isFinite(unusedLeaveDays) ? Math.max(0, unusedLeaveDays) : 0;
  if (safeDays === 0) return 0;
  const dailyRate = getDailyRate(basicSalary, daysInMonth);
  return safeDays * dailyRate;
}

export type SalaryLeaveFundInput = {
  basicSalary: number;
  monthlyAnnualEntitlement: number;
  monthlyCasualEntitlement: number;
  remainingAnnualLeave: number;
  remainingCasualLeave: number;
  leaveDaysUsedThisMonth: number;
  leaveDaysUsedAnnualThisMonth?: number;
  leaveDaysUsedCasualThisMonth?: number;
  leaveDaysUsedUnpaidThisMonth?: number;
};

export type SalaryLeaveFundResult = {
  totalMonthlyEntitlement: number;
  remainingLeaveBalance: number;
  allowableLeaveThisMonth: number;
  allowableAnnualLeaveThisMonth: number;
  allowableCasualLeaveThisMonth: number;
  excessLeaveDays: number;
  excessAnnualLeaveDays: number;
  excessCasualLeaveDays: number;
  leaveFundDeduction: number;
};

export function calculateSalaryLeaveFund(input: SalaryLeaveFundInput): SalaryLeaveFundResult {
  const monthlyAnnualEntitlement = Math.max(0, input.monthlyAnnualEntitlement ?? 0);
  const monthlyCasualEntitlement = Math.max(0, input.monthlyCasualEntitlement ?? 0);
  const remainingAnnualLeave = Math.max(0, input.remainingAnnualLeave ?? 0);
  const remainingCasualLeave = Math.max(0, input.remainingCasualLeave ?? 0);

  const leaveDaysUsedAnnualThisMonth = Number.isFinite(input.leaveDaysUsedAnnualThisMonth)
    ? Math.max(0, input.leaveDaysUsedAnnualThisMonth ?? 0)
    : undefined;
  const leaveDaysUsedCasualThisMonth = Number.isFinite(input.leaveDaysUsedCasualThisMonth)
    ? Math.max(0, input.leaveDaysUsedCasualThisMonth ?? 0)
    : undefined;
  const leaveDaysUsedUnpaidThisMonth = Math.max(0, input.leaveDaysUsedUnpaidThisMonth ?? 0);
  const leaveDaysUsedThisMonth = Math.max(0, input.leaveDaysUsedThisMonth ?? 0);

  const totalMonthlyEntitlement = monthlyAnnualEntitlement + monthlyCasualEntitlement;
  const remainingLeaveBalance = remainingAnnualLeave + remainingCasualLeave;

  const allowableAnnualLeaveThisMonth = Math.min(monthlyAnnualEntitlement, remainingAnnualLeave);
  const allowableCasualLeaveThisMonth = Math.min(monthlyCasualEntitlement, remainingCasualLeave);
  const allowableLeaveThisMonth = allowableAnnualLeaveThisMonth + allowableCasualLeaveThisMonth;

  let excessAnnualLeaveDays = 0;
  let excessCasualLeaveDays = 0;
  let excessLeaveDays = 0;

  if (leaveDaysUsedAnnualThisMonth !== undefined || leaveDaysUsedCasualThisMonth !== undefined) {
    const annualUsed = leaveDaysUsedAnnualThisMonth ?? 0;
    const casualUsed = leaveDaysUsedCasualThisMonth ?? 0;
    excessAnnualLeaveDays = Math.max(0, annualUsed - allowableAnnualLeaveThisMonth);
    excessCasualLeaveDays = Math.max(0, casualUsed - allowableCasualLeaveThisMonth);
    excessLeaveDays = excessAnnualLeaveDays + excessCasualLeaveDays;
  } else {
    // No per-type breakdown provided. Use total allowable leave for excess
    // calculation so the leave fund only charges days beyond the combined
    // monthly entitlement.
    const excessTotal = Math.max(0, leaveDaysUsedThisMonth - allowableLeaveThisMonth);
    excessAnnualLeaveDays = excessTotal;
    excessCasualLeaveDays = 0;
    excessLeaveDays = excessTotal;
  }

  const leaveFundDeduction = (excessLeaveDays + leaveDaysUsedUnpaidThisMonth) * getDailyRate(input.basicSalary);

  return {
    totalMonthlyEntitlement,
    remainingLeaveBalance,
    allowableLeaveThisMonth,
    allowableAnnualLeaveThisMonth,
    allowableCasualLeaveThisMonth,
    excessLeaveDays,
    excessAnnualLeaveDays,
    excessCasualLeaveDays,
    leaveFundDeduction,
  };
}

/**
 * Calculate the annual bonus for an employee.
 *
 * Rules:
 *  1. The bonus is applied during December and January.
 *  2. The bonus amount is based on unused eligible leave days only:
 *       - annualBonus = unusedLeaveDays × dailyRate
 *  3. Maternity leave must be excluded from unusedLeaveDays by the caller.
 *
 * @param basicSalary      Monthly basic salary
 * @param joinDate         Employee's join date
 * @param unusedLeaveDays  Unused eligible leave days (maternity excluded)
 * @param asOfDate         Reference date (default: today)
 * @param daysInMonth      Working-day divisor for daily rate (default 30)
 *
 * @returns An object with:
 *   - isEligibleMonth  — whether the bonus applies this month
 *   - hasFullBonus     — whether the employee qualifies for the legacy full annual bonus eligibility
 *   - annualBonus      — the classic annual bonus amount, currently 0 under the unused-leave policy
 *   - unleaveBonus     — the unused-leave bonus based on remaining eligible leave days
 *   - totalBonus       — total bonus paid this month
 */
export function calculateAttendanceBonus(usedLeaveDaysLast3Months: number | undefined): number {
  return Number.isFinite(usedLeaveDaysLast3Months ?? 0) && (usedLeaveDaysLast3Months ?? 0) > 0 ? 0 : 300_000;
}

export function calculateAnnualBonus({
  basicSalary,
  joinDate,
  unusedLeaveDays,
  asOfDate = new Date(),
  daysInMonth = 30,
  employmentType,
  usedLeaveDaysLast3Months,
}: {
  basicSalary: number;
  joinDate: Date;
  unusedLeaveDays: number; // must NOT include maternity leave
  asOfDate?: Date;
  daysInMonth?: number;
  employmentType?: string;
  usedLeaveDaysLast3Months?: number;
}): {
  isEligibleMonth: boolean;
  hasFullBonus: boolean;
  annualBonus: number;
  unleaveBonus: number;
  totalBonus: number;
} {
  const asOf = asOfDate ?? new Date();
  const month = asOf.getMonth();
  const isEligibleMonth = month === 11 || month === 0;

  if (!isEligibleMonth) {
    return { isEligibleMonth: false, hasFullBonus: false, annualBonus: 0, unleaveBonus: 0, totalBonus: 0 };
  }

  const tenureMs = asOf.getTime() - joinDate.getTime();
  const tenureYears = tenureMs / (1000 * 60 * 60 * 24 * 365.25);
  const hasFullBonus = tenureYears >= 2;

  const unleaveBonus = calculateUnleaveBonus(basicSalary, unusedLeaveDays, daysInMonth);
  const annualBonus = 0;
  const totalBonus = annualBonus + unleaveBonus;

  return { isEligibleMonth, hasFullBonus, annualBonus, unleaveBonus, totalBonus };
}

/**
 * Compute unused eligible leave days for bonus purposes.
 * Maternity leave is intentionally excluded per policy.
 *
 * Pass the employee's leave balances keyed by leave type.
 * Any leave type not listed here is ignored.
 */
export function computeUnusedLeaveDaysForBonus(
  leaveBalances: Array<{ leaveType: string; remainingDays?: number; allocatedDays?: number; usedDays?: number; carriedForward?: number }>
): number {
  const EXCLUDED_TYPES = new Set(["MATERNITY"]);
  return leaveBalances
    .filter((b) => !EXCLUDED_TYPES.has(b.leaveType))
    .reduce((sum, b) => {
      const computedRemaining = Math.max(0, (b.allocatedDays ?? 0) + (b.carriedForward ?? 0) - (b.usedDays ?? 0));
      const remaining = Number.isFinite(b.remainingDays ?? NaN)
        ? Math.max(computedRemaining, b.remainingDays ?? 0)
        : computedRemaining;
      return sum + Math.max(0, remaining);
    }, 0);
}

export function computeRemainingAnnualLeaveForBonus(
  leaveBalances: Array<{ leaveType: string; remainingDays?: number; allocatedDays?: number; usedDays?: number; carriedForward?: number }>
): number {
  return leaveBalances
    .filter((b) => b.leaveType === "ANNUAL")
    .reduce((sum, b) => {
      const computedRemaining = Math.max(0, (b.allocatedDays ?? 0) + (b.carriedForward ?? 0) - (b.usedDays ?? 0));
      const remaining = Number.isFinite(b.remainingDays ?? NaN)
        ? Math.max(computedRemaining, b.remainingDays ?? 0)
        : computedRemaining;
      return sum + Math.max(0, remaining);
    }, 0);
}

/**
 * Calculate the late fund (deduction) based on minutes late after 8:30 AM.
 *
 * Office hours: 8:30 AM – 5:30 PM
 * Rules:
 *   0 – 4 min late   → No fine (grace period)
 *   5 – 9 min late   → 1,000 Ks
 *   10 – 14 min late  → 2,000 Ks
 *   15 – 29 min late  → 3,000 Ks
 *   30+ min late      → Daily Salary / 2  (basicSalary / 30 / 2)
 *
 * @param minutesLate  Minutes after 8:30 AM the employee arrived
 * @param basicSalary  Monthly basic salary (used for the 30+ min rule)
 */
export function calculateLateFund(minutesLate: number, basicSalary: number): number {
  if (!Number.isFinite(minutesLate) || minutesLate < 4) return 0;

  if (minutesLate <= 9) return 1_000;
  if (minutesLate <= 14) return 2_000;
  if (minutesLate <= 29) return 3_000;

  // 30+ minutes late → half of daily salary
  const dailySalary = basicSalary / 30;
  return Math.round(dailySalary / 2);
}

export function calculateAttendanceLateFund(checkInTime: string | null | undefined, checkOutTime: string | null | undefined, basicSalary: number): number {
  const parseTime = (value: string | null | undefined): number | null => {
    if (!value) return null;
    const s = String(value).trim();
    if (!s) return null;

    const parts = s.split(/[:.\s]+/).filter(Boolean);
    if (parts.length >= 2) {
      const hours = Number(parts[0]);
      const minutes = Number(parts[1]);
      if (Number.isFinite(hours) && Number.isFinite(minutes)) {
        return hours * 60 + minutes;
      }
    }

    const numeric = Number(s.replace(/[^0-9]/g, ""));
    if (!Number.isNaN(numeric)) {
      if (numeric <= 59) return numeric;
      const hours = Math.floor(numeric / 100);
      const minutes = numeric % 100;
      return hours * 60 + minutes;
    }

    return null;
  };

  const officeStartMinutes = 8 * 60 + 30;
  const officeEndMinutes = 17 * 60 + 30;
  const arrivalMinutes = parseTime(checkInTime);
  const departureMinutes = parseTime(checkOutTime);

  const arrivalLateMinutes = arrivalMinutes === null ? 0 : Math.max(0, arrivalMinutes - officeStartMinutes);
  const departureEarlyMinutes = departureMinutes === null ? 0 : Math.max(0, officeEndMinutes - departureMinutes);

  const arrivalDeduction = calculateLateFund(arrivalLateMinutes, basicSalary);
  const departureDeduction = calculateLateFund(departureEarlyMinutes, basicSalary);

  return arrivalDeduction + departureDeduction;
}

/**
 * Parse a "HH:MM" check-in time string and return minutes late after 8:30 AM.
 * Returns 0 if the employee arrived on time or early.
 */
export function getMinutesLate(checkInTime: string): number {
  const [h, m] = checkInTime.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  const arrivalMinutes = h * 60 + m;
  const officeStartMinutes = 8 * 60 + 30; // 8:30 AM
  return Math.max(0, arrivalMinutes - officeStartMinutes);
}
