const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Syncing user departmentName from departments...');
  const users = await prisma.user.findMany({ where: { departmentId: { not: null } }, select: { id: true, departmentId: true } });
  let updated = 0;
  for (const u of users) {
    const dept = await prisma.department.findUnique({ where: { id: u.departmentId } });
    if (dept) {
      await prisma.user.update({ where: { id: u.id }, data: { departmentName: dept.name } });
      updated++;
    }
  }
  console.log(`Updated ${updated} users`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
