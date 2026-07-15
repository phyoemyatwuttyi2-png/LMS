import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { buildMonthlyAttendanceSummaries } from '@/lib/attendance-summary';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const SHEET_PATH = path.join(process.cwd(), 'data', 'attendance', 'sheet.json');

async function ensureDir() {
  const dir = path.dirname(SHEET_PATH);
  try {
    await fs.mkdir(dir, { recursive: true });
  } catch (e) {}
}

export async function GET() {
  try {
    const raw = await fs.readFile(SHEET_PATH, 'utf8');
    const json = JSON.parse(raw || '[]');
    return NextResponse.json({ ok: true, sheet: json });
  } catch (e) {
    return NextResponse.json({ ok: true, sheet: [] });
  }
}

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    await ensureDir();
    await fs.writeFile(SHEET_PATH, JSON.stringify(payload.sheet || [], null, 2), 'utf8');
    await buildMonthlyAttendanceSummaries();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Failed to save sheet', err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
