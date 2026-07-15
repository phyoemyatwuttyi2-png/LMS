const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  const users = await prisma.user.findMany({ select: { id: true, employeeId: true, name: true }, orderBy: { employeeId: 'asc' }, take: 200 });
  console.log('users slice', users.slice(0, 20));
  const numeric = users.filter(u => /^\d+$/.test(String(u.employeeId))).map(u => ({ id: u.id, employeeId: u.employeeId, name: u.name }));
  console.log('numeric employeeIds', numeric.length, numeric.slice(0, 50));
  const employeeIds = users.map(u => u.employeeId).filter(Boolean);
  const counts = {};
  for (const id of employeeIds) counts[id] = (counts[id] ?? 0) + 1;
  const duplicates = Object.entries(counts).filter(([_, c]) => c > 1);
  console.log('duplicate employeeIds count', duplicates.length);
  await prisma.$disconnect();
})();
