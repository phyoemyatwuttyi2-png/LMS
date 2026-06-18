import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main(){
  const total = await prisma.leaveRequest.count()
  const withManager = await prisma.leaveRequest.count({ where: { managerId: { not: null } } })
  const withoutManager = total - withManager
  console.log(`total=${total}, withManager=${withManager}, withoutManager=${withoutManager}`)
}

main().catch(e=>{ console.error(e); process.exit(1) }).finally(()=>prisma.$disconnect())
