import { prisma } from '../src/lib/prisma';

async function run() {
  const employeeId = process.env.EMP_ID || '18';
  const start = process.env.START || '2026-04-27';
  const end = process.env.END || '2026-05-27';
  const gte = new Date(`${start}T00:00:00.000Z`);
  const lte = new Date(`${end}T23:59:59.999Z`);

  console.log('Querying deductions for', employeeId, start, end);
  const rows = await prisma.fingerprintAttendanceRecord.findMany({
    where: { employeeId: employeeId, date: { gte, lte } },
    select: { employeeId: true, employeeName: true, date: true, deductionAmount: true },
    orderBy: { date: 'asc' },
  });
  console.log('Found rows:', rows.length);
  let sum = 0;
  for (const r of rows) {
    console.log(r.date.toISOString(), r.deductionAmount);
    sum += Number(r.deductionAmount ?? 0);
  }
  console.log('SUM deductionAmount =', sum);
  await prisma.$disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
