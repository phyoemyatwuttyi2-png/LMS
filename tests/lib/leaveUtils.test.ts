import { describe, it, expect, vi, beforeEach } from 'vitest';

const { companyHolidayFindUnique } = vi.hoisted(() => ({
  companyHolidayFindUnique: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    companyHoliday: {
      findUnique: companyHolidayFindUnique,
    },
  },
}));

import { calculateBusinessDays } from '@/lib/leaveUtils';

describe('calculateBusinessDays', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('does not add adjacent weekends or public holidays to leave totals', async () => {
    companyHolidayFindUnique.mockImplementation(async ({ where }: { where: { date: Date } }) => {
      const target = where.date;
      return target.getFullYear() === 2026 && target.getMonth() === 6 && target.getDate() === 3 ? { id: 'h1' } : null;
    });

    const result = await calculateBusinessDays(new Date('2026-07-02'), new Date('2026-07-02'), false);

    expect(result).toBe(1);
  });
});
