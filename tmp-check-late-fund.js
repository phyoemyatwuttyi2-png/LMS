const fetch = global.fetch || require('node-fetch');
(async () => {
  try {
    const url = 'http://localhost:3000/api/hr-admin/salary/late-fund';
    const body = {
      employeeIds: ['18'],
      employeeNames: ['chan myae mg'],
      userIds: [],
      startDate: '2026-04-27',
      endDate: '2026-05-27',
    };
    console.log('Request body', body);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    console.log('status', res.status, 'ok', res.ok);
    console.log(JSON.stringify(json, null, 2));
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
