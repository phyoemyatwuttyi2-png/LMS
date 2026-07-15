const { PrismaClient } = require('@prisma/client');
(async () => {
  const prisma = new PrismaClient();
  const user = await prisma.user.findFirst({
    where: { name: 'Ma Ei Phyu' },
    select: { id: true, employeeId: true, name: true, role: true },
  });
  console.log('user', user);
  if (!user) {
    await prisma.$disconnect();
    return;
  }
  const leaveRequests = await prisma.leaveRequest.findMany({
    where: { userId: user.id, status: 'APPROVED' },
    orderBy: { startDate: 'desc' },
  });
  console.log('approved leaveRequests', leaveRequests.map((r) => ({
    id: r.id,
    leaveType: r.leaveType,
    totalDays: r.totalDays,
    isHalfDay: r.isHalfDay,
    startDate: r.startDate,
    endDate: r.endDate,
    isUnpaid: r.isUnpaid,
  })));
  await prisma.$disconnect();
})();
