const { PrismaClient } = require('./node_modules/@prisma/client');
const p = new PrismaClient();
(async () => {
  try {
    console.log('connecting...');
    await p.$connect();
    const res = await p.blacklist.findUnique({ where: { userId: 'does-not-exist' } });
    console.log('result', res);
  } catch (error) {
    console.error('error', error instanceof Error ? error.message : error);
  } finally {
    await p.$disconnect();
  }
})();
