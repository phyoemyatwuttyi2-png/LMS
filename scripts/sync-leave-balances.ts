import { PrismaClient } from '@prisma/client';
import { syncLeaveBalancesForUser } from '../src/lib/leaveEntitlements';

const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({ where: { isActive: true } });

  console.log(`Found ${users.length} active users. Syncing leave balances...`);

  for (const user of users) {
    try {
      await prisma.$transaction(async (tx) => {
        await syncLeaveBalancesForUser(tx as any, user.id, {
          joinDate: user.joinDate ?? null,
          employmentType: user.employmentType ?? null,
          referenceDate: new Date(),
          childbirthCount: user.childbirthCount ?? 0,
        });
      });
      console.log(`Synced leave balances for ${user.employeeId} (${user.id})`);
    } catch (err) {
      console.error(`Failed to sync ${user.employeeId} (${user.id}):`, err);
    }
  }

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  prisma.$disconnect();
  process.exit(1);
});
