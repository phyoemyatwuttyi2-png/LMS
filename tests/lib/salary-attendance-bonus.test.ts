import { describe, expect, it } from 'vitest';
import { calculateAttendanceBonus } from '../../src/LeaveCalculator';

describe('calculateAttendanceBonus', () => {
  it('returns the bonus when there are no leave days in the last three months', () => {
    expect(calculateAttendanceBonus(0)).toBe(300000);
  });

  it('returns zero when any leave day exists in the last three months', () => {
    expect(calculateAttendanceBonus(1)).toBe(0);
  });
});
