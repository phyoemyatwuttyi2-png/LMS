import { prisma } from './src/lib/prisma';

async function main() {
  const user = await prisma.user.findFirst({
    where: { OR: [{ employeeId: '18' }, { name: 'chan myae mg' }] },
    select: { id: true, employeeId: true, name: true, role: true, isActive: true, blacklist: true },
  });
  console.log(JSON.stringify(user, null, 2));
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
