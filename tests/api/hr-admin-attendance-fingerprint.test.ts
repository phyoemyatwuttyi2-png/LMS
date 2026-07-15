import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as XLSX from 'xlsx';

vi.mock('next-auth', () => ({ getServerSession: vi.fn() }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    fingerprintAttendanceImport: {
      create: vi.fn(),
      update: vi.fn(),
      count: vi.fn(),
      findMany: vi.fn(),
    },
    fingerprintAttendanceRecord: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  },
}));
vi.mock('@/lib/auth-options', () => ({ authOptions: {} }));
vi.mock('@/lib/session', () => ({ isHrUser: vi.fn(), requireHrAdmin: vi.fn() }));

const { getServerSession } = await import('next-auth');
const { prisma } = await import('@/lib/prisma');
const { isHrUser, requireHrAdmin } = await import('@/lib/session');

function makeReq(url: string, body: any) {
  return {
    url,
    json: async () => body,
  } as any;
}

function makeFormData(file: File) {
  const data = new FormData();
  data.append('file', file);
  return data;
}

describe('HR admin fingerprint attendance API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 403 when importing without HR session', async () => {
    (requireHrAdmin as any).mockRejectedValue(new Error('Unauthorized'));
    const { POST } = await import('../../src/app/api/hr-admin/attendance/fingerprint/import/route');
    const res = await POST({ url: 'http://localhost/api/hr-admin/attendance/fingerprint/import', formData: async () => makeFormData(new File([''], 'empty.xlsx')) } as any);
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 400 when no file is uploaded', async () => {
    (requireHrAdmin as any).mockResolvedValue({ user: { id: 'u1', role: 'HR_ADMIN' } });
    const { POST } = await import('../../src/app/api/hr-admin/attendance/fingerprint/import/route');
    const res = await POST({ url: 'http://localhost/api/hr-admin/attendance/fingerprint/import', formData: async () => new FormData() } as any);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error).toBe('No file uploaded');
  });

  it('loads fingerprint records when HR session is valid', async () => {
    (getServerSession as any).mockResolvedValue({ user: { id: 'u1' } });
    (isHrUser as any).mockReturnValue(true);
    (prisma.fingerprintAttendanceRecord.count as any).mockResolvedValue(1);
    (prisma.fingerprintAttendanceRecord.findMany as any).mockResolvedValue([
      { id: 'r1', employeeId: 'EMP-1', employeeName: 'Test User', date: new Date('2026-01-01'), checkInTime: '08:00', checkOutTime: '16:00', status: 'Present' },
    ]);

    const { GET } = await import('../../src/app/api/hr-admin/attendance/fingerprint/records/route');
    const res = await GET(new Request('http://localhost/api/hr-admin/attendance/fingerprint/records?page=1&pageSize=20'));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.total).toBe(1);
    expect(body.data[0].employeeId).toBe('EMP-1');
  });

  it('loads fingerprint import history when HR session is valid', async () => {
    (getServerSession as any).mockResolvedValue({ user: { id: 'u1' } });
    (isHrUser as any).mockReturnValue(true);
    (prisma.fingerprintAttendanceImport.count as any).mockResolvedValue(1);
    (prisma.fingerprintAttendanceImport.findMany as any).mockResolvedValue([
      { id: 'i1', filename: 'attendance.xlsx', uploadedAt: new Date('2026-01-01T12:00:00Z'), rowCount: 10, successCount: 9, duplicateCount: 0, errorCount: 1, uploader: { name: 'HR User' } },
    ]);

    const { GET } = await import('../../src/app/api/hr-admin/attendance/fingerprint/history/route');
    const res = await GET(new Request('http://localhost/api/hr-admin/attendance/fingerprint/history?page=1&pageSize=10'));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.data[0].filename).toBe('attendance.xlsx');
  });

  it('imports fingerprint attendance rows from Excel', async () => {
    (getServerSession as any).mockResolvedValue({ user: { id: 'u1', role: 'HR_ADMIN' } });
    (prisma.fingerprintAttendanceImport.create as any).mockResolvedValue({ id: 'imp1' });
    (prisma.fingerprintAttendanceImport.update as any).mockResolvedValue({});
    (prisma.fingerprintAttendanceRecord.findUnique as any).mockResolvedValue(null);
    (prisma.fingerprintAttendanceRecord.create as any).mockResolvedValue({});

    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet([
      { 'Employee ID': 'EMP-1', Name: 'Test User', Date: '2026-06-01', 'Check In': '08:00', 'Check Out': '17:00' },
    ]);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
    const data = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const file = new File([new Uint8Array(data)], 'attendance.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

    const { POST } = await import('../../src/app/api/hr-admin/attendance/fingerprint/import/route');
    const res = await POST({ url: 'http://localhost/api/hr-admin/attendance/fingerprint/import', formData: async () => makeFormData(file) } as any);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.successCount).toBe(1);
  });
});
