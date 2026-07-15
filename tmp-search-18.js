const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  try {
    const start = new Date('2026-04-27T00:00:00.000Z');
    const end = new Date('2026-05-27T23:59:59.999Z');

    const rows = await prisma.fingerprintAttendanceRecord.findMany({
      where: { date: { gte: start, lte: end } },
      select: { employeeId: true, employeeName: true, deductionAmount: true, checkInTime: true, checkOutTime: true, status: true },
    });

    const relevant = rows.filter(r => {
      const eid = String(r.employeeId ?? '').trim();
      const name = String(r.employeeName ?? '').trim().toLowerCase();
      return eid === '18' || eid === 'MG-0018' || name === 'chan myae mg';
    });

    const byEmployeeId = {};
    for (const r of relevant) {
      byEmployeeId[r.employeeId] = (byEmployeeId[r.employeeId] || 0) + 1;
    }
    console.log('relevant total rows', relevant.length);
    console.log('byEmployeeId', byEmployeeId);
    relevant.forEach(r => console.log(r.employeeId, r.employeeName, r.deductionAmount, r.checkInTime, r.checkOutTime, r.status));
  } catch (err) {
    console.error(err);
  } finally {
    await prisma.$disconnect();
  }
})();
