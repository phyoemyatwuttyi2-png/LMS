import { PrismaClient } from '@prisma/client';
import computeOfficeTimeDeduction from './src/lib/officeTime';

async function main() {
  const prisma = new PrismaClient();
  try {
    const start = new Date('2026-04-27T00:00:00.000Z');
    const end = new Date('2026-05-27T23:59:59.999Z');
    const rows = await prisma.fingerprintAttendanceRecord.findMany({
      where: {
        employeeId: { in: ['18', 'MG-0018'] },
        date: { gte: start, lte: end },
      },
      orderBy: [{ date: 'asc' }],
    });
    console.log('rows', rows.length);
    let sumStored = 0;
    let sumComputed = 0;
    for (const r of rows) {
      const stored = Number(r.deductionAmount ?? 0);
      const ded = computeOfficeTimeDeduction(r.checkInTime, r.checkOutTime, undefined, r.status);
      const computed = stored > 0 ? stored : Number(ded.deductionAmount ?? ded.totalMonetaryDeduction ?? 0);
      sumStored += stored;
      sumComputed += computed;
      console.log(r.id, r.employeeId, r.employeeName, r.date?.toISOString().slice(0,10), 'stored', stored, 'computed', computed, 'status', r.status);
    }
    console.log('sumStored', sumStored, 'sumComputed', sumComputed);
  } finally {
    await new PrismaClient().$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
