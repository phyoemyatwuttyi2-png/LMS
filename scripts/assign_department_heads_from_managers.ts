const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('Assigning department headId from existing MANAGER users...')
  const depts = await prisma.department.findMany({ where: { headId: null } })
  let assigned = 0
  for (const d of depts) {
    const mgr = await prisma.user.findFirst({ where: { role: 'MANAGER', departmentId: d.id } })
    if (mgr) {
      await prisma.department.update({ where: { id: d.id }, data: { headId: mgr.id } })
      await prisma.user.update({ where: { id: mgr.id }, data: { departmentId: d.id, departmentName: d.name } })
      assigned++
      console.log(`Assigned ${mgr.name} as head of ${d.name}`)
    }
  }
  console.log(`Assigned ${assigned} department heads.`)
}

main().catch((e)=>{ console.error(e); process.exit(1)}).finally(async()=>{ prisma.$disconnect(); })
