import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock next-auth getServerSession
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

// Mock prisma client
const mockFindUnique = vi.fn();
const mockUpdate = vi.fn();
// Mock next-auth getServerSession
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

let lastTransaction: any = null;
const transactionMocks = {
  leaveRequestAggregate: vi.fn().mockResolvedValue({ _sum: { totalDays: 0 } }),
};
const mockTransaction = vi.fn();

// Mock prisma client with factory-created mocks inside the mock to avoid hoisting issues
// Mock prisma using the alias used in source files
vi.mock('@/lib/prisma', () => {
  return {
    prisma: {
      leaveRequest: {
        findUnique: vi.fn(),
        update: vi.fn(),
        aggregate: vi.fn().mockResolvedValue({ _sum: { totalDays: 0 } }),
      },
      user: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      employeeRecord: {
        updateMany: vi.fn(),
      },
      leaveBalance: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      notification: {
        create: vi.fn(),
      },
      $transaction: mockTransaction,
    },
  };
});

// Mock auth-options so the route import doesn't try to resolve runtime config
vi.mock('../../src/lib/auth-options', () => ({ authOptions: {} }));

import { getServerSession } from 'next-auth';

function makeReq(body: any) {
  return {
    json: async () => body,
  } as any;
}

beforeEach(() => {
  vi.clearAllMocks();
  lastTransaction = null;
  transactionMocks.leaveRequestAggregate.mockResolvedValue({ _sum: { totalDays: 0 } });
  mockTransaction.mockImplementation(async (callback: (tx: any) => Promise<unknown>) => {
    const tx = {
      leaveRequest: {
        update: vi.fn().mockResolvedValue({ id: 'lr1', status: 'APPROVED' }),
        aggregate: transactionMocks.leaveRequestAggregate,
      },
      leaveBalance: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'b1',
          usedDays: 0,
          allocatedDays: 10,
          carriedForward: 0,
        }),
        update: vi.fn(),
      },
      user: {
        update: vi.fn(),
      },
      employeeRecord: {
        updateMany: vi.fn(),
      },
    };
    lastTransaction = tx;
    return callback(tx);
  });
});

describe('Leave decision API', () => {
  it('returns 401 if unauthenticated', async () => {
    (getServerSession as any).mockResolvedValue(null);
    const { POST } = await import('../../src/app/api/leave/decision/route');
    const res = await POST(makeReq({}));
    const obj = await res.json();
    expect(res.status).toBe(401);
    expect(obj.error).toBe('Unauthenticated');
  });

  it('returns 400 when missing params', async () => {
    (getServerSession as any).mockResolvedValue({ user: { email: 'hr@skylark.com' } });
    const { POST } = await import('../../src/app/api/leave/decision/route');
    const res = await POST(makeReq({}));
    const obj = await res.json();
    expect(res.status).toBe(400);
    expect(obj.error).toBe('Missing parameters');
  });

  it('returns 404 when request not found', async () => {
    (getServerSession as any).mockResolvedValue({ user: { email: 'hr@skylark.com' } });
    const { prisma } = await import('@/lib/prisma');
    (prisma.leaveRequest.findUnique as any).mockResolvedValue(null);
    const { POST } = await import('../../src/app/api/leave/decision/route');
    const res = await POST(makeReq({ requestId: 'x', action: 'APPROVE' }));
    const obj = await res.json();
    expect(res.status).toBe(404);
    expect(obj.error).toBe('Request not found');
  });

  it('returns 403 when not authorized', async () => {
    (getServerSession as any).mockResolvedValue({ user: { email: 'manager@skylark.com', role: 'MANAGER' } });
    const { prisma } = await import('@/lib/prisma');
    (prisma.leaveRequest.findUnique as any).mockResolvedValue({ id: 'lr1', user: { id: 'u1', departmentId: 'd1' }, status: 'PENDING' });
    (prisma.user.findUnique as any).mockResolvedValue({ headedDepartment: null });
    const { POST } = await import('../../src/app/api/leave/decision/route');
    const res = await POST(makeReq({ requestId: 'lr1', action: 'APPROVE' }));
    const obj = await res.json();
    expect(res.status).toBe(403);
    expect(obj.error).toBe('Unauthorized');
  });

  it('approves request successfully', async () => {
    (getServerSession as any).mockResolvedValue({ user: { email: 'hr@skylark.com', role: 'HR_ADMIN', id: 'hr1' } });
    const { prisma } = await import('@/lib/prisma');
    (prisma.leaveRequest.findUnique as any).mockResolvedValue({
      id: 'lr1',
      userId: 'u1',
      user: { id: 'u1', departmentId: 'd1', employeeId: 'EMP-1001' },
      leaveType: 'ANNUAL',
      totalDays: 2,
      status: 'PENDING',
      managerNotes: '',
    });
    (prisma.user.findUnique as any).mockResolvedValue({ id: 'hr1', headedDepartment: null });
    (prisma.notification.create as any).mockResolvedValue({ id: 'n1' });

    const { POST } = await import('../../src/app/api/leave/decision/route');
    const res = await POST(makeReq({ requestId: 'lr1', action: 'APPROVE' }));
    const obj = await res.json();
    expect(res.status).toBe(200);
    expect(obj.success).toBe(true);
    expect(obj.status).toBe('APPROVED');
  });

  it('deducts leave balance for approved leave requests by recalculating approved totals', async () => {
    (getServerSession as any).mockResolvedValue({ user: { email: 'hr@skylark.com', role: 'HR_ADMIN', id: 'hr1' } });
    const { prisma } = await import('@/lib/prisma');
    (prisma.leaveRequest.findUnique as any).mockResolvedValue({
      id: 'lr2',
      userId: 'u2',
      user: { id: 'u2', departmentId: 'd1', employeeId: 'EMP-2002' },
      leaveType: 'UNPAID_MEDICAL',
      totalDays: 3,
      status: 'PENDING',
      managerNotes: '',
    });
    transactionMocks.leaveRequestAggregate.mockResolvedValue({ _sum: { totalDays: 5 } });
    (prisma.user.findUnique as any).mockResolvedValue({ id: 'hr1', headedDepartment: null });
    (prisma.notification.create as any).mockResolvedValue({ id: 'n2' });

    const { POST } = await import('../../src/app/api/leave/decision/route');
    await POST(makeReq({ requestId: 'lr2', action: 'APPROVE' }));

    const tx = lastTransaction;
    expect(tx.leaveRequest.aggregate).toHaveBeenCalledWith({
      _sum: { totalDays: true },
      where: {
        userId: 'u2',
        leaveType: { in: ['UNPAID_MEDICAL'] },
        status: 'APPROVED',
      },
    });
    expect(tx.leaveBalance.findUnique).toHaveBeenCalledWith({
      where: { userId_leaveType: { userId: 'u2', leaveType: 'UNPAID_MEDICAL' } },
    });
    expect(tx.leaveBalance.update).toHaveBeenCalledWith({
      where: { id: 'b1' },
      data: { usedDays: 5, remainingDays: 5 },
    });
  });

  it('normalizes UNPAID leave requests when updating balances', async () => {
    (getServerSession as any).mockResolvedValue({ user: { email: 'hr@skylark.com', role: 'HR_ADMIN', id: 'hr1' } });
    const { prisma } = await import('@/lib/prisma');
    (prisma.leaveRequest.findUnique as any).mockResolvedValue({
      id: 'lr4',
      userId: 'u4',
      user: { id: 'u4', departmentId: 'd1', employeeId: 'EMP-4004' },
      leaveType: 'UNPAID',
      totalDays: 4,
      status: 'PENDING',
      managerNotes: '',
    });
    transactionMocks.leaveRequestAggregate.mockResolvedValue({ _sum: { totalDays: 4 } });
    (prisma.user.findUnique as any).mockResolvedValue({ id: 'hr1', headedDepartment: null });
    (prisma.notification.create as any).mockResolvedValue({ id: 'n4' });

    const { POST } = await import('../../src/app/api/leave/decision/route');
    await POST(makeReq({ requestId: 'lr4', action: 'APPROVE' }));

    const tx = lastTransaction;
    expect(tx.leaveBalance.findUnique).toHaveBeenCalledWith({
      where: { userId_leaveType: { userId: 'u4', leaveType: 'UNPAID_MEDICAL' } },
    });
    expect(tx.leaveBalance.update).toHaveBeenCalledWith({
      where: { id: 'b1' },
      data: { usedDays: 4, remainingDays: 6 },
    });
  });

  it('restores leave balance when an approved request is rejected', async () => {
    (getServerSession as any).mockResolvedValue({ user: { email: 'hr@skylark.com', role: 'HR_ADMIN', id: 'hr1' } });
    const { prisma } = await import('@/lib/prisma');
    (prisma.leaveRequest.findUnique as any).mockResolvedValue({
      id: 'lr3',
      userId: 'u3',
      user: { id: 'u3', departmentId: 'd1', employeeId: 'EMP-3003' },
      leaveType: 'MEDICAL',
      totalDays: 2,
      status: 'APPROVED',
      managerNotes: '',
    });
    (prisma.user.findUnique as any).mockResolvedValue({ id: 'hr1', headedDepartment: null });
    (prisma.notification.create as any).mockResolvedValue({ id: 'n3' });

    const { POST } = await import('../../src/app/api/leave/decision/route');
    await POST(makeReq({ requestId: 'lr3', action: 'REJECT' }));

    const tx = lastTransaction;
    expect(tx.leaveBalance.findUnique).toHaveBeenCalledWith({
      where: { userId_leaveType: { userId: 'u3', leaveType: 'MEDICAL' } },
    });
    expect(tx.leaveBalance.update).toHaveBeenCalledWith({
      where: { id: 'b1' },
      data: { usedDays: 0, remainingDays: 10 },
    });
  });
});
