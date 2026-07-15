import { prisma } from './src/lib/prisma';

async function run() {
  const startDate = new Date('2026-04-27T00:00:00.000Z');
  const endDate = new Date('2026-05-27T23:59:59.999Z');
  const rows = await prisma.fingerprintAttendanceRecord.findMany({ where: { date: { gte: startDate, lte: endDate } }, take: 100 });
  console.log('attendance rows in date range', rows.length);
  const ids = Array.from(new Set(rows.map((row) => row.employeeId)));
  console.log('employeeIds', ids);
  console.log(JSON.stringify(rows.slice(0, 10), null, 2));

  const users = await prisma.user.findMany({ where: { employeeId: { in: ids } }, select: { employeeId: true, name: true, basicSalary: true, id: true } });
  console.log('matching users', JSON.stringify(users, null, 2));

  await prisma.$disconnect();
}

  await prisma.$disconnect();
}
run().catch((err) => { console.error(err); process.exit(1); });