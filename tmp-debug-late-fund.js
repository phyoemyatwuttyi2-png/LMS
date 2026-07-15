const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  const deductions = await prisma.fingerprintAttendanceRecord.findMany({
    where: { deductionAmount: { gt: 0 } },
    select: { employeeId: true, employeeName: true, date: true, deductionAmount: true, checkInTime: true, checkOutTime: true, status: true },
    orderBy: [{ date: 'desc' }, { employeeId: 'asc' }],
    take: 50,
  });
  console.log('deductions sample', deductions);
  const userIds = [...new Set(deductions.map((r) => r.employeeId).filter(Boolean))];
  const users = await prisma.user.findMany({
    where: { employeeId: { in: userIds } },
    select: { id: true, employeeId: true, name: true },
  });
  console.log('matching users', users);
  await prisma.$disconnect();
})();
