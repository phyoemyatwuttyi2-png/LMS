const { PrismaClient } = require('@prisma/client');
const { computeOfficeTimeDeduction } = require('./src/lib/officeTime');
(async () => {
  const prisma = new PrismaClient();
  try {
    const rows = await prisma.fingerprintAttendanceRecord.findMany({
      where: { employeeId: '18' },
      select: { employeeId: true, employeeName: true, date: true, deductionAmount: true, checkInTime: true, checkOutTime: true, status: true },
      orderBy: [{ date: 'asc' }],
    });
    for (const r of rows) {
      const computed = computeOfficeTimeDeduction(r.checkInTime, r.checkOutTime, undefined, r.status);
      console.log(
        r.date.toISOString().slice(0,10),
        r.checkInTime,
        r.checkOutTime,
        r.status,
        'stored', r.deductionAmount,
        'computedDeduction', computed.deductionAmount,
        'monetary', computed.totalMonetaryDeduction,
        'halfDay', computed.isHalfDay,
        'arrivalLate', computed.arrivalMinutesLate,
        'departureEarly', computed.departureMinutesEarly,
      );
    }
  } catch (e) {
    console.error(e);
  } finally {
    await prisma.$disconnect();
  }
})();
