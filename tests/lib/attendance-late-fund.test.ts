import { describe, expect, it } from 'vitest';
import { calculateAttendanceLateFund } from '../../src/LeaveCalculator';

describe('calculateAttendanceLateFund', () => {
  it('uses the 08:30 to 17:30 office window for late fund calculation', () => {
    expect(calculateAttendanceLateFund('08:40', '17:30', 300000)).toBe(2000);
  });

  it('4 minutes late or early is subject to the 1,000 MMK rule', () => {
    expect(calculateAttendanceLateFund('08:34', '17:30', 300000)).toBe(1000);
    expect(calculateAttendanceLateFund('08:30', '17:26', 300000)).toBe(1000);
  });

  it('supports compact numeric time values and still applies the late-rule deduction', () => {
    expect(calculateAttendanceLateFund('0830', '1730', 300000)).toBe(0);
    expect(calculateAttendanceLateFund('0834', '1730', 300000)).toBe(1000);
    expect(calculateAttendanceLateFund('0835', '1730', 300000)).toBe(1000);
    expect(calculateAttendanceLateFund('0840', '1720', 300000)).toBe(4000);
  });

  it('adds the half-day penalty for an overlong late arrival', () => {
    expect(calculateAttendanceLateFund('09:10', '17:30', 300000)).toBe(5000);
  });
});
