const { PrismaClient } = require('@prisma/client');

async function main() {
  const prisma = new PrismaClient();
  try {
    const matches = await prisma.notification.findMany({
      where: { message: { contains: 'UNPAID_MEDICAL' } },
    });
    console.log('Found', matches.length, 'notifications to update');
    for (const n of matches) {
      const newMsg = n.message.replace(/UNPAID_MEDICAL/g, 'Unpaid Leave');
      await prisma.notification.update({ where: { id: n.id }, data: { message: newMsg } });
    }
    console.log('Done.');
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main();
