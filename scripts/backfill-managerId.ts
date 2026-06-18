import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Starting backfill of LeaveRequest.managerId...')

  const requests = await prisma.leaveRequest.findMany({
    where: { managerId: null },
    include: { user: { include: { department: true } } },
  })

  console.log(`Found ${requests.length} leave requests without managerId`)

  let updated = 0
  for (const req of requests) {
    const headId = req.user?.department?.headId
    if (headId) {
      await prisma.leaveRequest.update({ where: { id: req.id }, data: { managerId: headId } })
      updated++
    } else {
      console.log(`Skipping ${req.id}: user ${req.userId} has no department headId`)
    }
  }

  console.log(`Backfill complete. Updated ${updated} records.`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
