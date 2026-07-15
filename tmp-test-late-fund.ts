import { POST } from './src/app/api/hr-admin/salary/late-fund/route';

async function main() {
  const request = new Request('http://localhost/api/hr-admin/salary/late-fund', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      employeeIds: ['18'],
      employeeNames: ['chan myae mg'],
      startDate: '2026-04-27',
      endDate: '2026-05-27',
    }),
  });

  const response = await POST(request as any);
  const body = await response.json();
  console.log(JSON.stringify(body, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
