const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const recs = await prisma.salaryRecord.findMany({ orderBy: { createdAt: 'desc' }, take: 10 });
  console.log('Latest salary records:', JSON.stringify(recs, null, 2));
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
