import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

function codeFromName(name: string) {
  if (!name) return 'DEPT'
  const parts = name.split(/[^A-Za-z0-9]+/).filter(Boolean)
  if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase()
  return parts.map(p=>p[0]).join('').slice(0,3).toUpperCase()
}

async function main() {
  console.log('Scanning users for missing departments...')
  const users = await prisma.user.findMany({ where: { departmentId: null, departmentName: { not: null } }, select: { id: true, departmentName: true } })
  const distinctNames = Array.from(new Set(users.map(u=>u.departmentName?.trim()).filter(Boolean)))
  console.log('Distinct department names needing departments:', distinctNames)
  let created = 0
  for (const name of distinctNames) {
    if (!name) continue
    const existing = await prisma.department.findFirst({ where: { name } })
    if (existing) continue
    const codeBase = codeFromName(name)
    let code = codeBase
    let i = 1
    while (await prisma.department.findFirst({ where: { code } })) {
      code = `${codeBase}${i}`
      i++
    }
    const dept = await prisma.department.create({ data: { name, code, description: `Auto-created for users with departmentName='${name}'` } })
    await prisma.user.updateMany({ where: { departmentId: null, departmentName: name }, data: { departmentId: dept.id } })
    await prisma.employeeRecord.updateMany({ where: { departmentName: name }, data: { departmentName: name } })
    console.log(`Created department ${dept.name} (${dept.code}) and assigned users.`)
    created++
  }
  console.log(`Created ${created} departments.`)
}

main().catch((e)=>{ console.error(e); process.exit(1)}).finally(async()=>{ await prisma.$disconnect() })
