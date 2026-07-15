const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  const rows = await prisma.fingerprintAttendanceRecord.findMany({
    where: {
      OR: [
        { deductionAmount: { gt: 0 } },
        { checkInTime: { not: null } },
        { checkOutTime: { not: null } },
      ],
    },
    select: { employeeId: true, employeeName: true, date: true, deductionAmount: true, checkInTime: true, checkOutTime: true, status: true },
    orderBy: [{ date: 'desc' }, { employeeId: 'asc' }],
    take: 100,
  });
  console.log('attendance rows with time or deduction:', rows.length);
  for (const row of rows.slice(0, 20)) {
    console.log(JSON.stringify(row));
  }
  await prisma.$disconnect();
})();
