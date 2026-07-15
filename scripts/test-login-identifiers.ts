import { validateCredentials } from '../src/lib/auth';

async function main() {
  const ids = ['SA-0001', 'superadmin@skylark.com', 'superadmin', '+94771234567'];
  for (const identifier of ids) {
    try {
      const user = await validateCredentials(identifier, 'Admin@123');
      console.log('IDENT:', identifier, '=>', user ? `OK (${user.id}, role=${user.role})` : 'FAIL');
    } catch (err) {
      console.error('ERROR for', identifier, err);
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
