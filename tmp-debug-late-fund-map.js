const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  const ids = await prisma.fingerprintAttendanceRecord.findMany({
    where: { employeeId: { not: null } },
    select: { employeeId: true, employeeName: true },
    distinct: ['employeeId'],
    orderBy: { employeeId: 'asc' },
    take: 100,
  });
  console.log('attendance distinct employeeIds', ids.map((r) => r.employeeId));
  const users = await prisma.user.findMany({
    where: { employeeId: { in: ids.map((r) => r.employeeId).filter(Boolean) } },
    select: { id: true, employeeId: true, name: true },
  });
  console.log('users matching same employeeId', users);
  const names = ids.map((r) => r.employeeName).filter(Boolean).slice(0, 100);
  const usersByName = await prisma.user.findMany({
    where: { name: { in: names } },
    select: { id: true, employeeId: true, name: true },
  });
  console.log('users matching employeeName', usersByName);
  await prisma.$disconnect();
})();
