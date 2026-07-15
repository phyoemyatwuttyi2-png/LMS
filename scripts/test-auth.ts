import { validateCredentials } from '../src/lib/auth';

(async () => {
  const res = await validateCredentials('HR-0001', 'HrAdmin@123');
  console.log('validateCredentials(HR-0001):', !!res, res ? { id: res.id, email: res.email, role: res.role } : null);

  const res2 = await validateCredentials('hr@skylark.com', 'HrAdmin@123');
  console.log('validateCredentials(hr@skylark.com):', !!res2, res2 ? { id: res2.id } : null);

  const res3 = await validateCredentials('SA-0001', 'Admin@123');
  console.log('validateCredentials(SA-0001):', !!res3, res3 ? { id: res3.id } : null);
})();
