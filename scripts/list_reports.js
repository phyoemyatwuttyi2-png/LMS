const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const r = await prisma.reportSubmission.findMany({ take: 50 });
  console.log(JSON.stringify(r, null, 2));
  await prisma.$disconnect();
}

main().catch(e=>{ console.error(e); process.exit(1) })
