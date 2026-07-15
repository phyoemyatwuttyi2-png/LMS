const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  try {
    const start = new Date('2026-04-27T00:00:00.000Z');
    const end = new Date('2026-05-27T23:59:59.999Z');
    const rows = await prisma.fingerprintAttendanceRecord.findMany({
      where: { employeeId: '18', date: { gte: start, lte: end } },
      select: { employeeId: true, employeeName: true, date: true, deductionAmount: true, checkInTime: true, checkOutTime: true, status: true },
      orderBy: { date: 'asc' },
    });
    console.log('count', rows.length);
    rows.forEach((r) => console.log(JSON.stringify(r)));
  } catch (err) {
    console.error(err);
  } finally {
    await prisma.$disconnect();
  }
})();
