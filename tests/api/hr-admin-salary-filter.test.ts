import { beforeEach, describe, expect, it, vi } from 'vitest';

const findManyMock = vi.fn();
const leaveRequestAggregateMock = vi.fn();
const leaveRequestFindManyMock = vi.fn();

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findMany: findManyMock },
    leaveRequest: {
      aggregate: leaveRequestAggregateMock,
      findMany: leaveRequestFindManyMock,
    },
  },
}));

describe('HR salary preview filters', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findManyMock.mockResolvedValue([]);
    leaveRequestAggregateMock.mockResolvedValue({ _sum: { totalDays: 0 } });
    leaveRequestFindManyMock.mockResolvedValue([]);
  });

  it('does not include super admins in the salary calculation scope', async () => {
    const { POST } = await import('../../src/app/api/hr-admin/salary/preview/route');

    const req = { json: async () => ({}) } as any;
    const res = await POST(req);

    expect(res.status).toBe(200);

    const where = findManyMock.mock.calls[0]?.[0]?.where;
    const roleFilters = Array.isArray(where?.AND)
      ? where.AND.filter((clause: unknown) => clause && typeof clause === 'object' && 'role' in (clause as Record<string, unknown>))
      : [];

    expect(roleFilters).toEqual(expect.arrayContaining([expect.objectContaining({ role: { not: 'SUPER_ADMIN' } })]));
    expect(roleFilters.some((clause: any) => clause?.role?.in?.includes('SUPER_ADMIN'))).toBe(false);
  });
});
