import { prisma } from "../src/lib/prisma";

async function main() {
  console.log('Updating LeaveTypeConfig displayName for UNPAID_MEDICAL...');
  const res = await prisma.leaveTypeConfig.updateMany({
    where: { code: 'UNPAID_MEDICAL' },
    data: { displayName: 'Unpaid Leave' },
  });
  console.log(`Updated ${res.count} records.`);
}

main()
  .then(() => { console.log('Done'); process.exit(0); })
  .catch((e) => { console.error(e); process.exit(1); });
