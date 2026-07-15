import { prisma } from './src/lib/prisma';

async function main() {
  const recs = await prisma.fingerprintAttendanceRecord.findMany({
    where: {
      employeeId: '18',
      date: {
        gte: new Date('2026-04-27T00:00:00.000Z'),
        lte: new Date('2026-05-27T23:59:59.999Z'),
      },
    },
    select: {
      date: true,
      deductionAmount: true,
      employeeId: true,
      employeeName: true,
      checkInTime: true,
      checkOutTime: true,
      status: true,
    },
  });
  console.log(JSON.stringify(recs, null, 2));
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
