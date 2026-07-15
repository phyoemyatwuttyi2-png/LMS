import { describe, it, expect } from 'vitest';
import {
  isLastMonthOfYear,
  calculateUnleaveBonus,
  calculateAnnualBonus,
  computeUnusedLeaveDaysForBonus,
  getDailyRate,
  calculateSalaryLeaveFund,
  calculateNetSalary,
  calculateOvertime,
} from '../../src/LeaveCalculator';

// ─── isLastMonthOfYear ────────────────────────────────────────────────────────

describe('isLastMonthOfYear', () => {
  it('returns true for December', () => {
    expect(isLastMonthOfYear(new Date('2026-12-01'))).toBe(true);
    expect(isLastMonthOfYear(new Date('2026-12-31'))).toBe(true);
  });

  it('returns false for any non-December month', () => {
    for (let m = 0; m <= 10; m++) {
      expect(isLastMonthOfYear(new Date(2026, m, 1))).toBe(false);
    }
  });
});

// ─── calculateUnleaveBonus ────────────────────────────────────────────────────

describe('calculateUnleaveBonus', () => {
  it('returns 0 for 0 unused days', () => {
    expect(calculateUnleaveBonus(300_000, 0)).toBe(0);
  });

  it('returns 0 for invalid salary', () => {
    expect(calculateUnleaveBonus(0, 5)).toBe(0);
    expect(calculateUnleaveBonus(-1, 5)).toBe(0);
  });

  it('returns unusedDays × dailyRate', () => {
    const basic = 300_000;
    const days = 5;
    const expected = getDailyRate(basic) * days; // 300000/30 * 5 = 50000
    expect(calculateUnleaveBonus(basic, days)).toBeCloseTo(expected);
  });

  it('clamps negative unused days to 0', () => {
    expect(calculateUnleaveBonus(300_000, -3)).toBe(0);
  });
});

// ─── computeUnusedLeaveDaysForBonus ──────────────────────────────────────────

describe('computeUnusedLeaveDaysForBonus', () => {
  it('sums all leave types except MATERNITY', () => {
    const balances = [
      { leaveType: 'ANNUAL', remainingDays: 5 },
      { leaveType: 'MEDICAL', remainingDays: 3 },
      { leaveType: 'MATERNITY', remainingDays: 56 }, // must be excluded
      { leaveType: 'CASUAL', remainingDays: 2 },
    ];
    expect(computeUnusedLeaveDaysForBonus(balances)).toBe(10);
  });

  it('returns 0 when only MATERNITY balance exists', () => {
    const balances = [{ leaveType: 'MATERNITY', remainingDays: 56 }];
    expect(computeUnusedLeaveDaysForBonus(balances)).toBe(0);
  });

  it('clamps negative remainingDays to 0', () => {
    const balances = [
      { leaveType: 'ANNUAL', remainingDays: -2 },
      { leaveType: 'CASUAL', remainingDays: 4 },
    ];
    expect(computeUnusedLeaveDaysForBonus(balances)).toBe(4);
  });

  it('falls back to allocated minus used when remainingDays is missing', () => {
    const balances = [
      { leaveType: 'ANNUAL', allocatedDays: 12, usedDays: 4 },
      { leaveType: 'CASUAL', allocatedDays: 10, usedDays: 2 },
    ];
    expect(computeUnusedLeaveDaysForBonus(balances)).toBe(16);
  });

  it('returns 0 for empty balances', () => {
    expect(computeUnusedLeaveDaysForBonus([])).toBe(0);
  });
});

// ─── calculateOvertime ─────────────────────────────────────────────────────

describe('calculateOvertime', () => {
  it('pays overtime for HR_ADMIN but not for HR_HOD or MANAGER', () => {
    const basicSalary = 300_000;
    const overtimeHours = 5;

    const hrAdmin = calculateOvertime(basicSalary, overtimeHours, 30, { role: 'HR_ADMIN' });
    const hrHod = calculateOvertime(basicSalary, overtimeHours, 30, { role: 'HR_HOD' });
    const manager = calculateOvertime(basicSalary, overtimeHours, 30, { role: 'MANAGER' });

    expect(hrAdmin.overtimePay).toBeGreaterThan(0);
    expect(hrAdmin.replacementLeaveHours).toBe(0);
    expect(hrHod.overtimePay).toBe(0);
    expect(hrHod.replacementLeaveHours).toBeGreaterThan(0);
    expect(manager.overtimePay).toBe(0);
    expect(manager.replacementLeaveHours).toBeGreaterThan(0);
  });
});

// ─── calculateAnnualBonus ─────────────────────────────────────────────────────

describe('calculateAnnualBonus', () => {
  const decemberDate = new Date('2026-12-15');
  const nonDecemberDate = new Date('2026-06-15');
  const basic = 300_000;

  // Build a join date that produces EXACTLY `years * 365.25 days` of gap from `from`,
  // matching the formula inside calculateAnnualBonus.
  function joinDateWithYears(years: number, from = decemberDate): Date {
    const msPerYear = 1000 * 60 * 60 * 24 * 365.25;
    return new Date(from.getTime() - years * msPerYear);
  }

  it('returns all zeros when not in December or January', () => {
    const result = calculateAnnualBonus({
      basicSalary: basic,
      joinDate: joinDateWithYears(3),
      unusedLeaveDays: 10,
      asOfDate: nonDecemberDate,
    });
    expect(result.isEligibleMonth).toBe(false);
    expect(result.totalBonus).toBe(0);
    expect(result.annualBonus).toBe(0);
    expect(result.unleaveBonus).toBe(0);
  });

  it('applies annual bonus in January as well as December', () => {
    const januaryDate = new Date('2027-01-15');
    const unusedLeaveDays = 8;
    const result = calculateAnnualBonus({
      basicSalary: basic,
      joinDate: joinDateWithYears(3, januaryDate),
      unusedLeaveDays,
      asOfDate: januaryDate,
    });

    expect(result.isEligibleMonth).toBe(true);
    expect(result.hasFullBonus).toBe(true);
    expect(result.annualBonus).toBe(0);
    expect(result.unleaveBonus).toBeCloseTo(getDailyRate(basic) * unusedLeaveDays);
    expect(result.totalBonus).toBeCloseTo(getDailyRate(basic) * unusedLeaveDays);
  });

  it('2+ years employee in December gets unused leave bonus only', () => {
    const unusedLeaveDays = 8;
    // Use 3 full years so there is no ambiguity around the 2-year boundary
    const result = calculateAnnualBonus({
      basicSalary: basic,
      joinDate: joinDateWithYears(3),
      unusedLeaveDays,
      asOfDate: decemberDate,
    });

    expect(result.isEligibleMonth).toBe(true);
    expect(result.hasFullBonus).toBe(true);
    expect(result.annualBonus).toBe(0);
    expect(result.unleaveBonus).toBeCloseTo(getDailyRate(basic) * unusedLeaveDays);
    expect(result.totalBonus).toBeCloseTo(getDailyRate(basic) * unusedLeaveDays);
  });

  it('< 2 years employee in December gets only unleave bonus (no full annual bonus)', () => {
    const unusedLeaveDays = 6;
    const result = calculateAnnualBonus({
      basicSalary: basic,
      joinDate: joinDateWithYears(1),
      unusedLeaveDays,
      asOfDate: decemberDate,
    });

    expect(result.isEligibleMonth).toBe(true);
    expect(result.hasFullBonus).toBe(false);
    expect(result.annualBonus).toBe(0);
    expect(result.unleaveBonus).toBeCloseTo(getDailyRate(basic) * unusedLeaveDays);
    expect(result.totalBonus).toBe(result.unleaveBonus);
  });

  it('< 2 years with 0 unused leave days gets zero bonus', () => {
    const result = calculateAnnualBonus({
      basicSalary: basic,
      joinDate: joinDateWithYears(1),
      unusedLeaveDays: 0,
      asOfDate: decemberDate,
    });

    expect(result.totalBonus).toBe(0);
    expect(result.unleaveBonus).toBe(0);
    expect(result.annualBonus).toBe(0);
  });

  it('exactly 2 years tenure still uses unused leave daily-rate bonus', () => {
    // joinDateWithYears(2) places the join date at exactly 2*365.25 days ago,
    // so tenureYears === 2.0 exactly — this should still be eligible for bonus metadata.
    const joinDate = joinDateWithYears(2);

    const unusedLeaveDays = 5;
    const result = calculateAnnualBonus({
      basicSalary: basic,
      joinDate,
      unusedLeaveDays,
      asOfDate: decemberDate,
    });

    expect(result.hasFullBonus).toBe(true);
    expect(result.annualBonus).toBe(0);
    expect(result.unleaveBonus).toBeCloseTo(getDailyRate(basic) * unusedLeaveDays);
    expect(result.totalBonus).toBeCloseTo(getDailyRate(basic) * unusedLeaveDays);
  });

  it('2+ years employee with 0 unused leave gets zero bonus under the new policy', () => {
    const result = calculateAnnualBonus({
      basicSalary: basic,
      joinDate: joinDateWithYears(3),
      unusedLeaveDays: 0,
      asOfDate: decemberDate,
    });

    expect(result.hasFullBonus).toBe(true);
    expect(result.annualBonus).toBe(0);
    expect(result.unleaveBonus).toBe(0);
    expect(result.totalBonus).toBe(0);
  });

  it('attendance incentive is not applied under the new unused leave-only bonus policy', () => {
    const result = calculateAnnualBonus({
      basicSalary: basic,
      joinDate: joinDateWithYears(3),
      unusedLeaveDays: 0,
      asOfDate: decemberDate,
      employmentType: "Permanent",
      usedLeaveDaysLast3Months: 0,
    });

    expect(result.hasFullBonus).toBe(true);
    expect(result.annualBonus).toBe(0);
    expect(result.unleaveBonus).toBe(0);
    expect(result.totalBonus).toBe(0);
  });
});

// ─── calculateSalaryLeaveFund ─────────────────────────────────────────────────

describe('calculateSalaryLeaveFund', () => {
  it('does not deduct leave fund when leave use is within monthly entitlement and remaining balance', () => {
    const result = calculateSalaryLeaveFund({
      basicSalary: 300_000,
      monthlyAnnualEntitlement: 2,
      monthlyCasualEntitlement: 1,
      remainingAnnualLeave: 5,
      remainingCasualLeave: 3,
      leaveDaysUsedThisMonth: 2,
    });

    expect(result.totalMonthlyEntitlement).toBe(3);
    expect(result.remainingLeaveBalance).toBe(8);
    expect(result.allowableLeaveThisMonth).toBe(3);
    expect(result.excessLeaveDays).toBe(0);
    expect(result.leaveFundDeduction).toBe(0);
  });

  it('deducts one day salary when annual leave use exceeds one-month entitlement', () => {
    const result = calculateSalaryLeaveFund({
      basicSalary: 300_000,
      monthlyAnnualEntitlement: 1,
      monthlyCasualEntitlement: 0,
      remainingAnnualLeave: 11,
      remainingCasualLeave: 0,
      leaveDaysUsedThisMonth: 2,
    });

    expect(result.totalMonthlyEntitlement).toBe(1);
    expect(result.remainingLeaveBalance).toBe(11);
    expect(result.allowableLeaveThisMonth).toBe(1);
    expect(result.excessLeaveDays).toBe(1);
    expect(result.leaveFundDeduction).toBeCloseTo(300_000 / 30);
  });

  it('deducts one day salary when annual leave is used beyond annual entitlement even with casual entitlement available', () => {
    const result = calculateSalaryLeaveFund({
      basicSalary: 300_000,
      monthlyAnnualEntitlement: 1,
      monthlyCasualEntitlement: 1,
      remainingAnnualLeave: 5,
      remainingCasualLeave: 5,
      leaveDaysUsedThisMonth: 2,
      leaveDaysUsedAnnualThisMonth: 2,
      leaveDaysUsedCasualThisMonth: 0,
    });

    expect(result.totalMonthlyEntitlement).toBe(2);
    expect(result.allowableAnnualLeaveThisMonth).toBe(1);
    expect(result.allowableCasualLeaveThisMonth).toBe(1);
    expect(result.excessAnnualLeaveDays).toBe(1);
    expect(result.excessCasualLeaveDays).toBe(0);
    expect(result.excessLeaveDays).toBe(1);
    expect(result.leaveFundDeduction).toBeCloseTo(300_000 / 30);
  });

  it('deducts leave fund when leave use exceeds allowable monthly entitlement', () => {
    const result = calculateSalaryLeaveFund({
      basicSalary: 300_000,
      monthlyAnnualEntitlement: 2,
      monthlyCasualEntitlement: 1,
      remainingAnnualLeave: 5,
      remainingCasualLeave: 3,
      leaveDaysUsedThisMonth: 5,
    });

    expect(result.totalMonthlyEntitlement).toBe(3);
    expect(result.remainingLeaveBalance).toBe(8);
    expect(result.allowableLeaveThisMonth).toBe(3);
    expect(result.excessLeaveDays).toBe(2);
    expect(result.leaveFundDeduction).toBeCloseTo(2 * (300_000 / 30));
  });

  it('deducts salary for unpaid medical leave days even when annual/casual entitlement is unused', () => {
    const result = calculateSalaryLeaveFund({
      basicSalary: 300_000,
      monthlyAnnualEntitlement: 2,
      monthlyCasualEntitlement: 1,
      remainingAnnualLeave: 5,
      remainingCasualLeave: 3,
      leaveDaysUsedThisMonth: 0,
      leaveDaysUsedUnpaidThisMonth: 2,
    });

    expect(result.totalMonthlyEntitlement).toBe(3);
    expect(result.allowableLeaveThisMonth).toBe(3);
    expect(result.excessLeaveDays).toBe(0);
    expect(result.leaveFundDeduction).toBeCloseTo(2 * (300_000 / 30));
  });

  it('subtracts income tax and SSB when calculating net salary', () => {
    const result = calculateNetSalary({
      basicSalary: 300_000,
      overtime: 50_000,
      bonus: 20_000,
      lateFund: 10_000,
      leaveFund: 15_000,
      ssbDeduction: 5_000,
      incomeTax: 25_000,
    });

    expect(result.netSalary).toBe(300_000 + 50_000 + 20_000 - 10_000 - 15_000 - 5_000 - 25_000);
  });
});
