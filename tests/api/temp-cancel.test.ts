import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock fs/promises unlink
vi.mock('fs/promises', () => ({ default: { unlink: vi.fn() } }));

function makeJsonReq(body: any) {
  return {
    headers: { get: (_: string) => 'application/json' },
    json: async () => body,
  } as any;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('Temp cancel API', () => {
  it('returns 400 for invalid payload', async () => {
    const { POST } = await import('../../src/app/api/uploads/temp/cancel/route');
    const res = await POST(makeJsonReq({}));
    const obj = await res.json();
    expect(res.status).toBe(400);
    expect(obj.error).toBe('invalid_temp_filename');
  });

  it('deletes existing temp file and returns 200', async () => {
    const fs = await import('fs/promises');
    (fs as any).default.unlink.mockResolvedValue(undefined);
    const { POST } = await import('../../src/app/api/uploads/temp/cancel/route');
    const res = await POST(makeJsonReq({ tempFilename: '12345-report.pdf.tmp' }));
    const obj = await res.json();
    expect(res.status).toBe(200);
    expect(obj.success).toBe(true);
    expect((fs as any).default.unlink).toHaveBeenCalled();
  });

  it('returns 404 if file not found', async () => {
    const fs = await import('fs/promises');
    const eno = new Error('nope');
    (eno as any).code = 'ENOENT';
    (fs as any).default.unlink.mockRejectedValue(eno);
    const { POST } = await import('../../src/app/api/uploads/temp/cancel/route');
    const res = await POST(makeJsonReq({ tempFilename: 'missing.tmp' }));
    const obj = await res.json();
    expect(res.status).toBe(404);
    expect(obj.error).toBe('not_found');
  });
});
