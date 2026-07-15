import { PrismaClient } from '@prisma/client';
import computeOfficeTimeDeduction from './src/lib/officeTime';

async function run() {
  const prisma = new PrismaClient();
  const start = new Date('2026-04-27T00:00:00.000Z');
  const end = new Date('2026-05-27T23:59:59.999Z');
  const rows = await prisma.fingerprintAttendanceRecord.findMany({
    where: { employeeId: '102', date: { gte: start, lte: end } },
    orderBy: [{ date: 'asc' }],
  });
  console.log('rows', rows.length);
  let sumStored = 0;
  let sumComputed = 0;
  let sumValue = 0;
  for (const r of rows) {
    const stored = Number(r.deductionAmount ?? 0);
    const hasAttendance = Boolean(r.checkInTime || r.checkOutTime);
    const computed = Number(computeOfficeTimeDeduction(r.checkInTime, r.checkOutTime, undefined, r.status).deductionAmount ?? 0);
    const value = stored > 0 || !hasAttendance ? stored : computed;
    sumStored += stored;
    sumComputed += computed;
    sumValue += value;
    console.log(r.date.toISOString().slice(0,10), r.checkInTime, r.checkOutTime, r.status, 'stored', stored, 'computed', computed, 'value', value);
  }
  console.log({ sumStored, sumComputed, sumValue });
  await prisma.$disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
