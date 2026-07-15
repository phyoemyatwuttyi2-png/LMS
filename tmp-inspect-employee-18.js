const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  try {
    const user = await prisma.user.findFirst({ where: { OR: [{ employeeId: '18' }, { name: 'chan myae mg' }] }, select: { id: true, employeeId: true, name: true, basicSalary: true } });
    console.log('USER:', user);
    const records = await prisma.fingerprintAttendanceRecord.findMany({ where: { date: { gte: new Date('2026-04-27T00:00:00.000Z'), lte: new Date('2026-05-27T23:59:59.999Z') } }, select: { id: true, employeeId: true, employeeName: true, date: true, deductionAmount: true, checkInTime: true, checkOutTime: true, status: true } });
    console.log('TOTAL ROWS:', records.length);
    const related = records.filter(r => r.employeeId === '18' || r.employeeId === 'MG-0018' || String(r.employeeName).toLowerCase() === 'chan myae mg');
    console.log('RELATED ROWS:', related.length);
    related.forEach(r => console.log(r.employeeId, r.employeeName, r.date.toISOString().slice(0,10), r.deductionAmount, r.status));
  } catch (err) {
    console.error(err);
  } finally {
    await prisma.$disconnect();
  }
})();
