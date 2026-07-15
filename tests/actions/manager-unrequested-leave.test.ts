import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
    },
    leaveBalance: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    leaveRequest: {
      create: vi.fn(),
    },
    notification: {
      create: vi.fn(),
    },
  },
}));

vi.mock('@/lib/leaveEntitlements', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/leaveEntitlements')>();
  return {
    ...actual,
    syncLeaveBalancesForUser: vi.fn(),
  };
});

vi.mock('@/lib/leaveUtils', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/leaveUtils')>();
  return {
    ...actual,
    calculateBusinessDays: vi.fn(),
    calculateAvailablePaidLeaveDays: vi.fn(),
  };
});

vi.mock('fs/promises', () => ({
  default: {
    mkdir: vi.fn(),
    writeFile: vi.fn(),
    unlink: vi.fn(),
  },
}));

vi.mock('@/lib/mailer', () => ({
  default: vi.fn(),
}));

import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';
import { createUnrequestedLeave } from '@/app/actions/manager/unrequested';
import { calculateAvailablePaidLeaveDays, calculateBusinessDays } from '@/lib/leaveUtils';

describe('createUnrequestedLeave', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('splits emergency leave into casual-paid and unpaid requests when casual balance is insufficient', async () => {
    (getServerSession as any).mockResolvedValue({
      user: { id: 'manager-1', name: 'Manager One', role: 'MANAGER' },
    });

    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'employee-1',
      name: 'Jane Doe',
      employmentType: 'Permanent',
      joinDate: '2020-01-01',
    });
    (prisma.leaveBalance.findUnique as any).mockResolvedValue({
      id: 'balance-1',
      allocatedDays: 5,
      carriedForward: 0,
      usedDays: 4,
      remainingDays: 100,
    });
    (prisma.leaveRequest.create as any).mockResolvedValue({ id: 'req-1', status: 'APPROVED' });
    (prisma.user.findMany as any).mockResolvedValue([]);
    (calculateBusinessDays as any).mockResolvedValue(2);
    (calculateAvailablePaidLeaveDays as any).mockResolvedValue(1);

    const formData = new FormData();
    formData.set('employeeId', 'employee-1');
    formData.set('leaveType', 'EMERGENCY');
    formData.set('date', '2026-07-10');
    formData.set('reason', 'Urgent issue');

    await expect(createUnrequestedLeave(formData as any)).resolves.toBeUndefined();

    expect(prisma.leaveRequest.create).toHaveBeenCalledTimes(2);
    const createdTypes = (prisma.leaveRequest.create as any).mock.calls.map((call: any) => call[0].data.leaveType);
    expect(createdTypes).toEqual(['EMERGENCY', 'UNPAID_MEDICAL']);
    expect((prisma.leaveRequest.create as any).mock.calls[0][0].data.totalDays).toBe(1);
    expect((prisma.leaveRequest.create as any).mock.calls[1][0].data.totalDays).toBe(1);
    expect((prisma.leaveRequest.create as any).mock.calls[1][0].data.isUnpaid).toBe(true);
  });
});
