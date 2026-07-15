import { PrismaClient } from '@prisma/client';

async function main() {
  const prisma = new PrismaClient();
  try {
    const startDate = '2026-04-27';
    const endDate = '2026-05-27';
    const start = new Date(`${startDate}T00:00:00.000Z`);
    const end = new Date(`${endDate}T23:59:59.999Z`);

    const employeeIds = ['MG-0018'];
    const employeeNames = ['Chan Myae Mg'];
    const userIds = ['cmr6imw2w000jfejqc5g7h1cu'];

    const normalizeEmployeeId = (value: unknown): string | null => {
      const raw = value == null ? '' : String(value).trim();
      if (!raw) return null;
      const numeric = raw.replace(/[^0-9]/g, '');
      return numeric ? String(Number(numeric)) : raw;
    };

    const rawEmployeeIds = employeeIds.map((id) => String(id).trim()).filter(Boolean);
    const normalizedEmployeeIds = Array.from(
      new Set(rawEmployeeIds.map(normalizeEmployeeId).filter(Boolean) as string[]),
    );

    const attendanceWhereOr: any[] = [];
    if (normalizedEmployeeIds.length) {
      attendanceWhereOr.push({ employeeId: { in: normalizedEmployeeIds } });
      attendanceWhereOr.push({ employeeId: { in: rawEmployeeIds } });
    }
    if (employeeNames.length) {
      attendanceWhereOr.push(...employeeNames.map((name) => ({ employeeName: { contains: String(name).trim() } })));
    }

    console.log('attendanceWhereOr:', JSON.stringify(attendanceWhereOr, null, 2));

    const rows = await prisma.fingerprintAttendanceRecord.findMany({
      where: {
        OR: attendanceWhereOr,
        date: { gte: start, lte: end },
      },
      select: { id: true, employeeId: true, employeeName: true, date: true, checkInTime: true, checkOutTime: true, status: true, deductionAmount: true },
      orderBy: [{ date: 'asc' }],
    });
    console.log('rows', rows.length);
    let sum = 0;
    const normalize = (value: unknown) => value == null ? '' : String(value).trim();
    for (const r of rows) {
      const val = Number(r.deductionAmount ?? 0);
      sum += val;
      console.log(r.id, normalize(r.employeeId), r.employeeName, r.date?.toISOString().slice(0,10), 'deduction', val, 'status', r.status);
    }
    console.log('sumStored', sum);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
