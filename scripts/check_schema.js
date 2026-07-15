const {PrismaClient} = require('@prisma/client');
(async ()=>{
  const p = new PrismaClient();
  try {
    const r = await p.$queryRawUnsafe("PRAGMA table_info('LeavePolicy')");
    const safe = r.map((row) => {
      const out = {};
      for (const k of Object.keys(row)) {
        const v = row[k];
        out[k] = typeof v === 'bigint' ? v.toString() : v;
      }
      return out;
    });
    console.log(JSON.stringify(safe, null, 2));
  } catch (e) {
    console.error('ERROR', e);
  } finally {
    await p.$disconnect();
  }
})().catch(e=>{console.error(e);process.exit(1)});
