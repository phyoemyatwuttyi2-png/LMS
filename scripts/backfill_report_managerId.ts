import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function main() {
  console.log('Starting backfill of ReportSubmission.managerId...')
  const reports = await prisma.reportSubmission.findMany({ include: { user: { include: { department: true } } } })
  console.log(`Found ${reports.length} reports (will filter for missing managerId)`)
  let updated = 0
  for (const r of reports) {
    if (r.managerId) continue
    const headId = (r as any).user?.department?.headId
    if (headId) {
      await prisma.reportSubmission.update({ where: { id: r.id }, data: { managerId: headId } })
      updated++
    } else {
      console.log(`Skipping ${r.id}: user ${r.userId} has no department headId`)
    }
  }
  console.log(`Backfill complete. Updated ${updated} records.`)
}

main().catch((e)=>{ console.error(e); process.exit(1)}).finally(async()=>{ await prisma.$disconnect() })
