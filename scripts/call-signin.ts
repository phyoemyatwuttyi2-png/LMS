// Use global fetch (Node 18+). Run with `npx tsx scripts/call-signin.ts`
(async () => {
  const url = 'http://localhost:3000/api/auth/callback/credentials';
  const params = new URLSearchParams();
  params.append('employeeId', 'HR-0001');
  params.append('password', 'HrAdmin@123');
  params.append('json', 'true');

  try {
    const res = await fetch(url, { method: 'POST', body: params, redirect: 'manual' });
    console.log('status', res.status);
    const text = await res.text();
    console.log('body:', text);
  } catch (e) {
    console.error(e);
  }
})();
