import { validateCredentials } from '../src/lib/auth';

async function main() {
  const user = await validateCredentials('SA-0001', 'Admin@123');
  console.log('VALIDATE_RESULT', user);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
