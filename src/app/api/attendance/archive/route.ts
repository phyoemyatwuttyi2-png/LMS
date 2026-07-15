import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { buildMonthlyAttendanceSummaries } from '@/lib/attendance-summary';

export const dynamic = 'force-dynamic';

const SHEET_DIR = path.join(process.cwd(), 'data', 'attendance');
const SHEET_PATH = path.join(SHEET_DIR, 'sheet.json');
const HISTORY_DIR = path.join(SHEET_DIR, 'history');

async function ensureDirs() {
  await fs.mkdir(HISTORY_DIR, { recursive: true });
}

export async function POST(request: Request) {
  try {
    const payload = await request.json().catch(() => ({}));
    const date = payload.date || new Date().toISOString().slice(0, 10);
    await ensureDirs();

    let sheet = [] as any[];
    try {
      const payload = await request.json().catch(() => ({}));
      sheet = Array.isArray(payload.sheet) ? payload.sheet : [];
      if (!sheet.length) {
        const raw = await fs.readFile(SHEET_PATH, 'utf8');
        sheet = JSON.parse(raw || '[]');
      }
    } catch (e) {
      try {
        const raw = await fs.readFile(SHEET_PATH, 'utf8');
        sheet = JSON.parse(raw || '[]');
      } catch (readErr) {
        sheet = [];
      }
    }

    // write history file named by date (append a numeric suffix if exists)
    let target = path.join(HISTORY_DIR, `${date}.json`);
    let idx = 1;
    while (true) {
      try {
        await fs.access(target);
        // file exists, bump
        target = path.join(HISTORY_DIR, `${date}_${idx}.json`);
        idx++;
      } catch (e) {
        break;
      }
    }

    await fs.writeFile(target, JSON.stringify({ date, sheet }, null, 2), 'utf8');

    // clear active sheet
    await fs.writeFile(SHEET_PATH, JSON.stringify([], null, 2), 'utf8');
    await buildMonthlyAttendanceSummaries();

    return NextResponse.json({ ok: true, archivedTo: target });
  } catch (err) {
    console.error('Archive failed', err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
