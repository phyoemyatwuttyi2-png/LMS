const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  const attendance = await prisma.fingerprintAttendanceRecord.findMany({
    select: { employeeId: true, employeeName: true },
    take: 200,
  });
  const users = await prisma.user.findMany({
    select: { id: true, employeeId: true, name: true },
  });
  const userNameMap = new Map(users.map(u => [String(u.name || '').trim().toLowerCase(), u]));
  const matches = [];
  const noMatches = [];
  for (const row of attendance) {
    const normalized = String(row.employeeName || '').trim().toLowerCase();
    if (!normalized) continue;
    const user = userNameMap.get(normalized);
    if (user) matches.push({ attendance: row, user });
    else noMatches.push(row);
  }
  console.log('exact lowercase matches', matches.length);
  if (matches.length) console.log(matches.slice(0, 20));
  console.log('no matches sample', noMatches.slice(0, 20));
  await prisma.$disconnect();
})();
