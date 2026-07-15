import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import fs from 'fs/promises';
import path from 'path';
import * as XLSX from 'xlsx';

const prisma = new PrismaClient();

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const file = form.get('file') as any;
    if (!file) return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const wb = XLSX.read(buffer, { type: 'buffer' });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows: any[] = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    const attendanceDir = path.join(process.cwd(), 'data', 'attendance');
    await fs.mkdir(attendanceDir, { recursive: true });

    const results = { mapped: 0, unmapped: 0, errors: [] as any[] };

    for (const row of rows) {
      try {
        const keys = Object.keys(row || {});
        const norm: any = {};
        for (const k of keys) norm[String(k).toLowerCase().trim()] = row[k];

        const empId = norm['employee id'] || norm['employeeid'] || norm['empid'] || norm['id'];
        const name = norm['name'] || norm['employee'] || norm['full name'];
        const datetime = norm['timestamp'] || norm['date time'] || norm['datetime'] || norm['time'] || norm['date'];

        let dateStr = '';
        let timeStr = '';

        if (datetime) {
          const dt = new Date(datetime);
          if (!isNaN(dt.getTime())) {
            dateStr = dt.toISOString().slice(0, 10);
            timeStr = dt.toTimeString().slice(0, 5);
          } else {
            const s = String(datetime).trim();
            const parts = s.split(/\s+/);
            if (parts.length >= 2) {
              const d = new Date(parts[0]);
              if (!isNaN(d.getTime())) dateStr = d.toISOString().slice(0, 10);
              timeStr = parts[1].slice(0, 5);
            } else {
              if (norm['date']) {
                const d = new Date(norm['date']);
                if (!isNaN(d.getTime())) dateStr = d.toISOString().slice(0, 10);
              }
              if (norm['time']) timeStr = String(norm['time']).slice(0, 5);
            }
          }
        }

        let user = null as any;
        if (empId) user = await prisma.user.findFirst({ where: { employeeId: String(empId) } });
        if (!user && name) user = await prisma.user.findFirst({ where: { name: String(name) } });

        if (!user) {
          results.unmapped++;
          continue;
        }

        const filePath = path.join(attendanceDir, `${user.id}.json`);
        let arr: any[] = [];
        try {
          const existing = await fs.readFile(filePath, 'utf8');
          arr = JSON.parse(existing || '[]');
        } catch (e) {
          arr = [];
        }

        arr.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, date: dateStr || new Date().toISOString().slice(0, 10), checkInTime: timeStr || '08:30' });
        await fs.writeFile(filePath, JSON.stringify(arr, null, 2), 'utf8');
        results.mapped++;
      } catch (err) {
        results.errors.push(String(err));
      }
    }

    return NextResponse.json({ ok: true, results });
  } catch (err) {
    console.error('Attendance import failed:', err);
    return NextResponse.json({ error: 'Import failed' }, { status: 500 });
  }
}
