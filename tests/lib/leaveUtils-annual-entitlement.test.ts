import { describe, it, expect, vi, beforeEach } from 'vitest';

const { companyHolidayFindUnique } = vi.hoisted(() => ({
  companyHolidayFindUnique: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    companyHoliday: {
      findUnique: companyHolidayFindUnique,
    },
    leaveRequest: {
      findMany: vi.fn().mockResolvedValue([]),
    },
  },
}));

import { calculateAvailablePaidLeaveDays } from '@/lib/leaveUtils';

describe('annual leave entitlement by selected dates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses selected leave date month for annual entitlement calculation', async () => {
    const joinDate = new Date('2025-08-15');
    const startDate = new Date('2026-08-01');
    const endDate = new Date('2026-08-05');

    const paid = await calculateAvailablePaidLeaveDays({
      userId: 'u1',
      leaveType: 'ANNUAL',
      joinDate,
      startDate,
      endDate,
      isHalfDay: false,
      balanceRemaining: 20,
    });

    expect(paid).toBeGreaterThan(0);
  });
});
