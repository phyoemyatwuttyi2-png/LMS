import { describe, it, expect, vi, beforeEach } from 'vitest';

let prisma: any;

function toDateOnlyString(date: Date) {
  return date.toISOString().split('T')[0];
}

function futureDate(offsetDays: number) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return toDateOnlyString(date);
}

// Mock next-auth getServerSession
vi.mock('next-auth', () => ({
  getServerSession: vi.fn(),
}));

// Mock prisma client
vi.mock('@/lib/prisma', () => {
  return {
    prisma: {
      leaveRequest: {
        create: vi.fn(),
        findFirst: vi.fn(),
        findMany: vi.fn().mockResolvedValue([]),
      },
      leaveBalance: {
        findUnique: vi.fn(),
      },
      restrictedDate: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      companyHoliday: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
      user: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        findFirst: vi.fn(),
      },
      notification: {
        create: vi.fn(),
      },
      department: {
        findUnique: vi.fn(),
      },
    },
  };
});

// Mock auth-options
vi.mock('../../src/lib/auth-options', () => ({ authOptions: {} }));

// Mock calculateBusinessDays while keeping policy helpers available
vi.mock('@/lib/leaveUtils', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/leaveUtils')>();
  return {
    ...actual,
    calculateBusinessDays: vi.fn(),
  };
});

// Mock fs/promises for multipart test
vi.mock('fs/promises', () => ({
  mkdir: vi.fn(),
  writeFile: vi.fn(),
  rename: vi.fn(),
  unlink: vi.fn(),
  readdir: vi.fn().mockResolvedValue([]),
  stat: vi.fn().mockResolvedValue({ mtimeMs: Date.now() }),
}));

import { getServerSession } from 'next-auth';

function makeJsonReq(body: any) {
  return {
    headers: { get: (_: string) => 'application/json' },
    json: async () => body,
  } as any;
}

function makeMultipartReq(form: any) {
  return {
    headers: { get: (_: string) => 'multipart/form-data; boundary=---' },
    formData: async () => form,
  } as any;
}

beforeEach(async () => {
  vi.resetAllMocks();
  prisma = (await import('@/lib/prisma')).prisma;
  prisma.user.findMany.mockResolvedValue([]);
  prisma.leaveRequest.findMany.mockResolvedValue([]);
  prisma.restrictedDate.findMany.mockResolvedValue([]);
});

describe('Leave submit API', () => {
  it('returns 401 if unauthenticated', async () => {
    (getServerSession as any).mockResolvedValue(null);
    const { POST } = await import('../../src/app/api/leave/submit/route');
    const res = await POST(makeJsonReq({}));
    const obj = await res.json();
    expect(res.status).toBe(401);
    expect(obj.error).toBe('Unauthenticated');
  });

  it('splits over-balance requests into paid and unpaid leave', async () => {
    (getServerSession as any).mockResolvedValue({ user: { id: 'u1', name: 'Alice' } });
    const { prisma } = await import('@/lib/prisma');
    const { calculateBusinessDays } = await import('@/lib/leaveUtils');
    (calculateBusinessDays as any).mockResolvedValue(3);
    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'u1',
      name: 'Alice',
      employmentType: 'Permanent',
      childbirthCount: 0,
      departmentId: 'd1',
      department: { headId: 'm1' },
      role: 'EMPLOYEE',
    });
    (prisma.leaveBalance.findUnique as any).mockResolvedValue({ remainingDays: 1 });
    (prisma.leaveRequest.findFirst as any).mockResolvedValue(null);
    (prisma.leaveRequest.create as any).mockResolvedValue({ id: 'lr1', status: 'PENDING' });

    const { POST } = await import('../../src/app/api/leave/submit/route');
    const res = await POST(makeJsonReq({ leaveType: 'ANNUAL', startDate: futureDate(2), endDate: futureDate(4) }));
    const obj = await res.json();
    expect(res.status).toBe(200);
    expect(obj.success).toBe(true);
    expect(prisma.leaveRequest.create).toHaveBeenCalledTimes(2);
    const createdData = (prisma.leaveRequest.create as any).mock.calls.map((call: any) => call[0].data);
    expect(createdData[0].leaveType).toBe('ANNUAL');
    expect(createdData[0].totalDays).toBe(1);
    expect(createdData[1].leaveType).toBe('UNPAID_MEDICAL');
    expect(createdData[1].totalDays).toBe(2);
    expect(createdData[1].isUnpaid).toBe(true);
  });

  it('converts excess monthly entitlement annual leave into unpaid leave', async () => {
    (getServerSession as any).mockResolvedValue({ user: { id: 'u4', name: 'Dana' } });
    const { prisma } = await import('@/lib/prisma');
    const { calculateBusinessDays } = await import('@/lib/leaveUtils');
    (calculateBusinessDays as any).mockResolvedValue(4);
    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'u4',
      name: 'Dana',
      employmentType: 'Permanent',
      childbirthCount: 0,
      departmentId: 'd1',
      department: { headId: 'm1' },
      role: 'EMPLOYEE',
      joinDate: '2020-01-01',
    });
    (prisma.leaveBalance.findUnique as any).mockResolvedValue({ remainingDays: 5 });
    (prisma.leaveRequest.findFirst as any).mockResolvedValue(null);
    (prisma.leaveRequest.create as any).mockResolvedValue({ id: 'lr2', status: 'PENDING' });

    const { POST } = await import('../../src/app/api/leave/submit/route');
    const res = await POST(makeJsonReq({ leaveType: 'ANNUAL', startDate: futureDate(2), endDate: futureDate(5) }));
    const obj = await res.json();

    expect(res.status).toBe(200);
    expect(obj.success).toBe(true);
    expect(prisma.leaveRequest.create).toHaveBeenCalledTimes(2);
    const createdData = (prisma.leaveRequest.create as any).mock.calls.map((call: any) => call[0].data);
    expect(createdData[0].leaveType).toBe('ANNUAL');
    expect(createdData[0].totalDays).toBe(1);
    expect(createdData[1].leaveType).toBe('UNPAID_MEDICAL');
    expect(createdData[1].totalDays).toBe(3);
    expect(createdData[1].isUnpaid).toBe(true);
  });

  it('allows 30 days of unpaid leave in one month even when unpaid balance is zero', async () => {
    (getServerSession as any).mockResolvedValue({ user: { id: 'u5', name: 'Eve' } });
    const { prisma } = await import('@/lib/prisma');
    const { calculateBusinessDays } = await import('@/lib/leaveUtils');
    (calculateBusinessDays as any).mockResolvedValue(30);
    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'u5',
      name: 'Eve',
      employmentType: 'Permanent',
      childbirthCount: 0,
      departmentId: 'd1',
      department: { headId: 'm1' },
      role: 'EMPLOYEE',
    });
    (prisma.leaveBalance.findUnique as any).mockResolvedValue({ remainingDays: 0 });
    (prisma.leaveRequest.findFirst as any).mockResolvedValue(null);
    (prisma.leaveRequest.create as any).mockResolvedValue({ id: 'lr3', status: 'PENDING' });

    const { POST } = await import('../../src/app/api/leave/submit/route');
    const res = await POST(makeJsonReq({ leaveType: 'UNPAID', startDate: futureDate(2), endDate: futureDate(32) }));
    const obj = await res.json();

    expect(res.status).toBe(200);
    expect(obj.success).toBe(true);
    expect(prisma.leaveRequest.create).toHaveBeenCalledTimes(1);
    const createdData = (prisma.leaveRequest.create as any).mock.calls[0][0].data;
    expect(createdData.leaveType).toBe('UNPAID_MEDICAL');
    expect(createdData.totalDays).toBe(30);
    expect(createdData.isUnpaid).toBe(true);
  });

  it('rejects unpaid leave requests that exceed the 30-day monthly unpaid limit', async () => {
    (getServerSession as any).mockResolvedValue({ user: { id: 'u6', name: 'Frank' } });
    const { prisma } = await import('@/lib/prisma');
    const { calculateBusinessDays } = await import('@/lib/leaveUtils');
    (calculateBusinessDays as any).mockResolvedValue(31);
    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'u6',
      name: 'Frank',
      employmentType: 'Permanent',
      childbirthCount: 0,
      departmentId: 'd1',
      department: { headId: 'm1' },
      role: 'EMPLOYEE',
    });
    (prisma.leaveBalance.findUnique as any).mockResolvedValue({ remainingDays: 0 });
    (prisma.leaveRequest.findFirst as any).mockResolvedValue(null);

    const { POST } = await import('../../src/app/api/leave/submit/route');
    const res = await POST(makeJsonReq({ leaveType: 'UNPAID', startDate: '2030-07-01', endDate: '2030-07-31' }));
    const obj = await res.json();

    expect(res.status).toBe(400);
    expect(obj.error).toContain('Unpaid leave cannot exceed 30 days in a calendar month');
  });

  it('returns 400 if medical leave submitted without certificate', async () => {
    (getServerSession as any).mockResolvedValue({ user: { id: 'u3', name: 'Carol' } });
    const { prisma } = await import('@/lib/prisma');
    const { calculateBusinessDays } = await import('@/lib/leaveUtils');
    (calculateBusinessDays as any).mockResolvedValue(1);
    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'u3',
      name: 'Carol',
      employmentType: 'Permanent',
      childbirthCount: 0,
      department: { headId: 'm1' },
    });

    const { POST } = await import('../../src/app/api/leave/submit/route');
    const res = await POST(makeJsonReq({ leaveType: 'MEDICAL', startDate: futureDate(2), endDate: futureDate(2) }));
    const obj = await res.json();
    expect(res.status).toBe(400);
    expect(obj.error).toContain('medical certificate');
  });

  it('creates request when balance sufficient', async () => {
    (getServerSession as any).mockResolvedValue({ user: { id: 'u1', name: 'Alice' } });
    const { prisma } = await import('@/lib/prisma');
    const { calculateBusinessDays } = await import('@/lib/leaveUtils');
    (calculateBusinessDays as any).mockResolvedValue(2);
    (prisma.leaveBalance.findUnique as any).mockResolvedValue({ remainingDays: 5 });
    (prisma.leaveRequest.create as any).mockResolvedValue({ id: 'lr1', status: 'PENDING' });
    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'u1',
      name: 'Alice',
      employmentType: 'Permanent',
      childbirthCount: 0,
      departmentId: 'd1',
      department: { headId: 'm1' },
    });

    const { POST } = await import('../../src/app/api/leave/submit/route');
    const res = await POST(makeJsonReq({ leaveType: 'ANNUAL', startDate: futureDate(2), endDate: futureDate(3) }));
    const obj = await res.json();
    expect(res.status).toBe(200);
    expect(obj.success).toBe(true);
    expect(obj.id).toBe('lr1');
  });

  it('returns 400 if an overlapping pending or approved leave exists', async () => {
    (getServerSession as any).mockResolvedValue({ user: { id: 'u1', name: 'Alice' } });
    const { prisma } = await import('@/lib/prisma');
    const { calculateBusinessDays } = await import('@/lib/leaveUtils');
    (calculateBusinessDays as any).mockResolvedValue(2);
    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'u1',
      name: 'Alice',
      employmentType: 'Permanent',
      childbirthCount: 0,
      departmentId: 'd1',
      department: { headId: 'm1' },
    });
    (prisma.leaveRequest.findFirst as any).mockResolvedValue({ id: 'overlap1', status: 'PENDING' });
    (prisma.leaveBalance.findUnique as any).mockResolvedValue({ remainingDays: 5 });

    const { POST } = await import('../../src/app/api/leave/submit/route');
    const res = await POST(makeJsonReq({ leaveType: 'ANNUAL', startDate: futureDate(2), endDate: futureDate(3) }));
    const obj = await res.json();
    expect(res.status).toBe(400);
    expect(obj.error).toBe(
      'You already have a pending or approved leave request for the selected date(s). Please wait for the current request to be processed or choose different dates.'
    );
  });

  it('handles multipart with medicalDocument and saves path', async () => {
    (getServerSession as any).mockResolvedValue({ user: { id: 'u2', name: 'Bob' } });
    const { prisma } = await import('@/lib/prisma');
    const { calculateBusinessDays } = await import('@/lib/leaveUtils');
    (calculateBusinessDays as any).mockResolvedValue(1);
    (prisma.leaveBalance.findUnique as any).mockResolvedValue({ remainingDays: 5 });
    (prisma.leaveRequest.create as any).mockResolvedValue({ id: 'lr2', status: 'PENDING' });
    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'u2',
      name: 'Bob',
      employmentType: 'Permanent',
      childbirthCount: 0,
      departmentId: 'd1',
      department: { headId: 'm1' },
    });

    const file = new File([Buffer.from('pdfdata')], 'report.pdf', { type: 'application/pdf' });
    const form = {
      get: (k: string) => {
        if (k === 'leaveType') return 'MEDICAL';
        if (k === 'startDate') return futureDate(2);
        if (k === 'endDate') return futureDate(2);
        if (k === 'reason') return 'Checkup';
        if (k === 'medicalDocument') return file;
        return null;
      },
      getAll: (k: string) => {
        return [];
      },
    };

    const { POST } = await import('../../src/app/api/leave/submit/route');
    const res = await POST(makeMultipartReq(form));
    const obj = await res.json();
    expect(res.status).toBe(200);
    expect(obj.success).toBe(true);
    // ensure prisma.create was called and medicalDocument set
    const called = (prisma.leaveRequest.create as any).mock.calls.length > 0;
    expect(called).toBe(true);
    const createdData = (prisma.leaveRequest.create as any).mock.calls[0][0].data;
    expect(createdData.medicalDocument).toBeDefined();
  });
});
