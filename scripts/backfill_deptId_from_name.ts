import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function main() {
  console.log('Backfilling user.departmentId from departmentName...')
  const users = await prisma.user.findMany({ where: { departmentId: null, departmentName: { not: null } }, select: { id: true, employeeId: true, departmentName: true } })
  console.log(`Found ${users.length} users with departmentName but missing departmentId`)
  let updated = 0
  for (const u of users) {
    if (!u.departmentName) {
      console.log(`Skipping user ${u.id} because departmentName is null`)
      continue
    }
    const dept = await prisma.department.findFirst({ where: { name: u.departmentName } })
    if (dept) {
      await prisma.user.update({ where: { id: u.id }, data: { departmentId: dept.id } })
      await prisma.employeeRecord.updateMany({ where: { employeeId: u.employeeId }, data: { departmentName: dept.name } })
      updated++
    } else {
      console.log(`No matching department for user ${u.id} name=${u.departmentName}`)
    }
  }
  console.log(`Updated ${updated} users`) 
}

main().catch((e)=>{ console.error(e); process.exit(1)}).finally(async()=>{ await prisma.$disconnect() })
