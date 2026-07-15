import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('next-auth', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    leaveRequest: {
      findUnique: vi.fn(),
      update: vi.fn(),
      aggregate: vi.fn().mockResolvedValue({ _sum: { totalDays: 0 } }),
    },
    leaveBalance: {
      findUnique: vi.fn().mockResolvedValue({ id: 'b1', allocatedDays: 10, carriedForward: 0 }),
      update: vi.fn().mockResolvedValue({}),
    },
    user: {
      update: vi.fn().mockResolvedValue({}),
    },
    employeeRecord: {
      updateMany: vi.fn().mockResolvedValue({}),
    },
    notification: { create: vi.fn().mockResolvedValue({}) },
    $transaction: vi.fn().mockImplementation(async (callback: any) => callback({
      leaveRequest: {
        update: vi.fn().mockResolvedValue({ id: 'lr1', status: 'APPROVED' }),
        aggregate: vi.fn().mockResolvedValue({ _sum: { totalDays: 0 } }),
      },
      leaveBalance: {
        findUnique: vi.fn().mockResolvedValue({ id: 'b1', allocatedDays: 10, carriedForward: 0 }),
        update: vi.fn().mockResolvedValue({}),
      },
      user: {
        update: vi.fn().mockResolvedValue({}),
      },
      employeeRecord: {
        updateMany: vi.fn().mockResolvedValue({}),
      },
    })),
  },
}));
vi.mock('@/lib/auth-options', () => ({ authOptions: {} }));
vi.mock('@/lib/mailer', () => ({ default: vi.fn() }));
vi.mock('@/lib/leaveEntitlements', () => ({ syncLeaveBalancesForUser: vi.fn() }));

import { getServerSession } from 'next-auth';
import { prisma } from '@/lib/prisma';

function makeReq(body: any) {
  return { json: async () => body } as any;
}

describe('Super admin manager leave decision API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (prisma.$transaction as any).mockImplementation(async (callback: any) => callback({
      leaveRequest: {
        update: vi.fn().mockResolvedValue({ id: 'lr1', status: 'APPROVED' }),
        aggregate: vi.fn().mockResolvedValue({ _sum: { totalDays: 0 } }),
      },
      leaveBalance: {
        findUnique: vi.fn().mockResolvedValue({ id: 'b1', allocatedDays: 10, carriedForward: 0 }),
        update: vi.fn().mockResolvedValue({}),
      },
      user: {
        update: vi.fn().mockResolvedValue({}),
      },
      employeeRecord: {
        updateMany: vi.fn().mockResolvedValue({}),
      },
    }));
  });

  it('allows super admin to approve leave requests submitted by department managers or HR HODs', async () => {
    (getServerSession as any).mockResolvedValue({ user: { id: 'sa1', role: 'SUPER_ADMIN', name: 'Super Admin' } });
    (prisma.leaveRequest.findUnique as any).mockResolvedValue({
      id: 'lr1',
      userId: 'u1',
      status: 'PENDING',
      leaveType: 'ANNUAL',
      managerNotes: '',
      user: { id: 'u1', role: 'MANAGER', email: 'manager@example.com', employeeId: 'EMP-1' },
    });
    (prisma.notification.create as any).mockResolvedValue({ id: 'n1' });

    const { POST } = await import('../../src/app/api/super-admin/manager/leave/decision/route');
    const res = await POST(makeReq({ requestId: 'lr1', action: 'APPROVE' }));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.status).toBe('APPROVED');
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it('blocks super admin from approving leave requests submitted by employees', async () => {
    (getServerSession as any).mockResolvedValue({ user: { id: 'sa1', role: 'SUPER_ADMIN', name: 'Super Admin' } });
    (prisma.leaveRequest.findUnique as any).mockResolvedValue({
      id: 'lr2',
      userId: 'u2',
      status: 'PENDING',
      leaveType: 'ANNUAL',
      managerNotes: '',
      user: { id: 'u2', role: 'EMPLOYEE', email: 'employee@example.com', employeeId: 'EMP-2' },
    });

    const { POST } = await import('../../src/app/api/super-admin/manager/leave/decision/route');
    const res = await POST(makeReq({ requestId: 'lr2', action: 'APPROVE' }));
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.error).toContain('Managers or HR HODs');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
