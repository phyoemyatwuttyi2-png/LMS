import { describe, expect, it } from 'vitest';
import { getLeaveRequestDateValidationError } from '../../src/lib/leaveValidation';

describe('getLeaveRequestDateValidationError', () => {
  it('allows requests submitted at least one day in advance', () => {
    const referenceDate = new Date('2026-06-30T00:00:00');

    expect(
      getLeaveRequestDateValidationError({
        startDate: '2026-07-01',
        endDate: '2026-07-02',
        referenceDate,
      })
    ).toBeNull();
  });

  it('rejects requests with a start date today or earlier', () => {
    const referenceDate = new Date('2026-06-30T00:00:00');

    expect(
      getLeaveRequestDateValidationError({
        startDate: '2026-06-30',
        endDate: '2026-07-01',
        referenceDate,
      })
    ).toBe('Leave requests must be submitted at least one day before the leave start date.');
  });

  it('rejects end dates earlier than the start date', () => {
    const referenceDate = new Date('2026-06-30T00:00:00');

    expect(
      getLeaveRequestDateValidationError({
        startDate: '2026-07-02',
        endDate: '2026-07-01',
        referenceDate,
      })
    ).toBe('End date cannot be earlier than the start date.');
  });
});
