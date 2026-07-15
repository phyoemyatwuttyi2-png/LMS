import { describe, it, expect } from 'vitest';
import { computeOfficeTimeDeduction } from '@/lib/officeTime';
import { calculateAttendanceDeductionTotal } from '@/lib/attendanceDeduction';

describe('computeOfficeTimeDeduction', () => {
  it('no lateness or early leave returns zero', () => {
    const res = computeOfficeTimeDeduction('08:30', '17:30');
    expect(res.isHalfDay).toBe(false);
    expect(res.totalMonetaryDeduction).toBe(0);
  });

  it('4 minutes late -> 1000', () => {
    const res = computeOfficeTimeDeduction('08:34', '17:30');
    expect(res.arrivalMinutesLate).toBe(4);
    expect(res.arrivalDeduction).toBe(1000);
    expect(res.totalMonetaryDeduction).toBe(1000);
  });

  it('5 minutes late -> 1000', () => {
    const res = computeOfficeTimeDeduction('08:35', '17:30');
    expect(res.arrivalDeduction).toBe(1000);
    expect(res.totalMonetaryDeduction).toBe(1000);
  });

  it('10 minutes late -> 2000', () => {
    const res = computeOfficeTimeDeduction('08:40', '17:30');
    expect(res.arrivalDeduction).toBe(2000);
  });

  it('15 minutes late -> 3000', () => {
    const res = computeOfficeTimeDeduction('08:45', '17:30');
    expect(res.arrivalDeduction).toBe(3000);
  });

  it('30 minutes late -> half day', () => {
    const res = computeOfficeTimeDeduction('09:00', '17:30');
    expect(res.isHalfDay).toBe(true);
  });

  it('early leave 10 minutes -> 2000', () => {
    const res = computeOfficeTimeDeduction('08:30', '17:20');
    expect(res.departureMinutesEarly).toBe(10);
    expect(res.departureDeduction).toBe(2000);
    expect(res.totalMonetaryDeduction).toBe(2000);
  });

  it('both late and early deductions add up', () => {
    const res = computeOfficeTimeDeduction('08:40', '17:20');
    // arrival 10 -> 2000, departure 10 -> 2000
    expect(res.totalMonetaryDeduction).toBe(4000);
  });

  it('partial attendance or 00:00 times are treated as half-day', () => {
    const res1 = computeOfficeTimeDeduction('08:30', null);
    expect(res1.isHalfDay).toBe(true);
    expect(res1.totalMonetaryDeduction).toBe(0);

    const res2 = computeOfficeTimeDeduction(null, '17:30');
    expect(res2.isHalfDay).toBe(true);
    expect(res2.totalMonetaryDeduction).toBe(0);

    const res3 = computeOfficeTimeDeduction('00:00', '17:30');
    expect(res3.isHalfDay).toBe(true);
    expect(res3.totalMonetaryDeduction).toBe(0);

    const res4 = computeOfficeTimeDeduction('08:30', '00:00');
    expect(res4.isHalfDay).toBe(true);
    expect(res4.totalMonetaryDeduction).toBe(0);
  });

  it('applies half-day deduction from daily salary for partial attendance', () => {
    const res = computeOfficeTimeDeduction('08:30', null, 1_500_000);
    expect(res.isHalfDay).toBe(true);
    expect(res.deductionAmount).toBe(25_000);
  });

  it('combines partial status with late arrival for the correct total deduction', () => {
    const res = computeOfficeTimeDeduction('08:52', null, 1_500_000, 'Partial');
    expect(res.arrivalMinutesLate).toBe(22);
    expect(res.arrivalDeduction).toBe(3000);
    expect(res.isHalfDay).toBe(true);
    expect(res.deductionAmount).toBe(28_000);
  });

  it('adds fixed policy deductions plus half-day amount when salary is provided', () => {
    const res = computeOfficeTimeDeduction('09:00', '17:30', 1_500_000);
    expect(res.isHalfDay).toBe(true);
    expect(res.deductionAmount).toBe(25_000);
  });

  it('treats an explicit Partial status as a half-day deduction', () => {
    const res = computeOfficeTimeDeduction('08:35', '17:30', 1_500_000, 'Partial');
    expect(res.isHalfDay).toBe(true);
    expect(res.deductionAmount).toBe(25_000 + 1000);
  });

  it('sums attendance deductions across records into the late fine total', () => {
    const records = [
      { checkInTime: '08:35', checkOutTime: '17:30', basicSalary: 1_500_000, status: null },
      { checkInTime: '09:00', checkOutTime: '17:30', basicSalary: 1_500_000, status: null },
    ];

    const total = calculateAttendanceDeductionTotal(records);

    expect(total).toBe(25_000 + 1000);
  });
});
