import { PrismaClient } from '@prisma/client';
import computeOfficeTimeDeduction from './src/lib/officeTime';

const prisma = new PrismaClient();

function normalizeEmployeeId(value: unknown): string | null {
  const raw = value == null ? '' : String(value).trim();
  if (!raw) return null;
  const numeric = raw.replace(/[^0-9]/g, '');
  return numeric ? String(Number(numeric)) : raw;
}

async function run() {
  const rows = await prisma.fingerprintAttendanceRecord.findMany({
    where: { employeeId: '102' },
    orderBy: [{ date: 'asc' }],
  });
  console.log('rows', rows.length);
  const users = await prisma.user.findMany({
    where: { OR: [ { employeeId: '102' }, { employeeId: 'MG-0102' }, { name: { contains: 'Kyaw Kyaw Lin' } } ] },
    select: { id: true, employeeId: true, name: true, basicSalary: true },
  });
  console.log('users', users);
  for (const row of rows) {
    const normalized = normalizeEmployeeId(row.employeeId);
    const user = users.find(u => u.employeeId === row.employeeId || (normalized && normalizeEmployeeId(u.employeeId) === normalized) || (row.employeeName && u.name?.trim().toLowerCase() === row.employeeName.trim().toLowerCase()));
    const basic = user?.basicSalary;
    const computed = Number(computeOfficeTimeDeduction(row.checkInTime, row.checkOutTime, basic ?? undefined, row.status).deductionAmount ?? 0);
    console.log({ date: row.date.toISOString(), status: row.status, checkIn: row.checkInTime, checkOut: row.checkOutTime, stored: row.deductionAmount, basicSalary: basic, computed });
  }
  await prisma.$disconnect();
}

run().catch((err) => { console.error(err); process.exit(1); });