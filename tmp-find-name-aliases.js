const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  try {
    const start = new Date('2026-04-27T00:00:00.000Z');
    const end = new Date('2026-05-27T23:59:59.999Z');
    const name = 'chan myae mg';
    const records = await prisma.fingerprintAttendanceRecord.findMany({
      where: { employeeName: { contains: name } },
      select: { employeeId: true, employeeName: true, date: true, deductionAmount: true, checkInTime: true, checkOutTime: true, status: true },
    });
    const ids = {};
    for (const r of records) {
      ids[r.employeeId] = (ids[r.employeeId] || 0) + 1;
    }
    console.log('records count by name contains', records.length);
    console.log('employeeId counts', ids);
    records.forEach(r => console.log(r.employeeId, r.employeeName, r.date.toISOString().slice(0,10), r.deductionAmount, r.status));
  } catch (err) {
    console.error(err);
  } finally {
    await prisma.$disconnect();
  }
})();
