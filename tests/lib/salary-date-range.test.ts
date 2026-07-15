import { describe, expect, it } from 'vitest';
import { resolveSalaryDateRange } from '../../src/lib/salary-date-range';

describe('resolveSalaryDateRange', () => {
  it('uses the selected salary start and end dates for custom salary runs', () => {
    const range = resolveSalaryDateRange({
      salaryPeriod: 'Custom',
      salaryPeriodStart: '2026-01-01',
      salaryPeriodEnd: '2026-01-31',
    });

    expect(range.startDate.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(range.endDate.toISOString()).toBe('2026-01-31T23:59:59.999Z');
  });

  it('falls back to the current month when no custom date range is provided', () => {
    const range = resolveSalaryDateRange({
      salaryPeriod: 'Monthly',
      asOfDate: new Date('2026-02-10T12:00:00.000Z'),
    });

    expect(range.startDate.toISOString()).toBe('2026-02-01T00:00:00.000Z');
    expect(range.endDate.toISOString()).toBe('2026-02-28T23:59:59.999Z');
  });
});
