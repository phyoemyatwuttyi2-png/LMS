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
  const employeeIds = ['102'];
  const employeeNames = ['Kyaw Kyaw lin'];
  const userIds: string[] = [];
  const startDate = '2026-04-27';
  const endDate = '2026-05-27';
  const gte = new Date(`${startDate}T00:00:00.000Z`);
  const lte = new Date(`${endDate}T23:59:59.999Z`);

  const rawEmployeeIds = employeeIds.map((id) => String(id).trim()).filter(Boolean);
  const normalizedEmployeeIds = Array.from(new Set(rawEmployeeIds.map(normalizeEmployeeId).filter(Boolean) as string[]));
  const exactEmployeeIds = Array.from(new Set([...rawEmployeeIds, ...normalizedEmployeeIds]));
  const attendanceWhereOr: any[] = [];
  if (exactEmployeeIds.length) attendanceWhereOr.push({ employeeId: { in: exactEmployeeIds } });
  if (employeeNames.length) attendanceWhereOr.push(...employeeNames.map((name) => ({ employeeName: { contains: String(name).trim() } })));

  const users = await prisma.user.findMany({
    where: {
      OR: [
        ...(rawEmployeeIds.length ? [{ employeeId: { in: rawEmployeeIds } }] : []),
        ...(normalizedEmployeeIds.length ? [{ employeeId: { in: normalizedEmployeeIds } }] : []),
        ...(employeeNames.length ? employeeNames.map((name) => ({ name: { contains: String(name).trim() } })) : []),
      ],
    },
    select: { id: true, employeeId: true, name: true, basicSalary: true },
  });
  console.log('matched users', users);

  const rows = await prisma.fingerprintAttendanceRecord.findMany({
    where: {
      OR: attendanceWhereOr,
      date: { gte, lte },
    },
    orderBy: [{ date: 'asc' }],
  });
  console.log('attendance rows', rows.length);

  const salaryByEmployeeId = new Map<string, number | undefined>();
  const userIdByEmployeeId = new Map<string, string>();
  const userIdByEmployeeNumeric = new Map<string, string>();
  const userIdByName = new Map<string, string>();
  for (const user of users) {
    if (user.employeeId) {
      const rawId = String(user.employeeId);
      const normalized = normalizeEmployeeId(rawId);
      const salary = user.basicSalary ?? undefined;
      if (normalized) {
        salaryByEmployeeId.set(normalized, salary);
        userIdByEmployeeNumeric.set(normalized, user.id);
      }
      userIdByEmployeeId.set(rawId, user.id);
      salaryByEmployeeId.set(rawId, salary);
    }
    if (user.name) {
      userIdByName.set(String(user.name).trim().toLowerCase(), user.id);
    }
  }

  const map: Record<string, number> = {};
  const rowTotalsByKey: Record<string, number> = {};
  const leaveAdjustmentsByUser: Record<string, number> = {};

  for (const r of rows) {
    const normalizedName = r.employeeName ? String(r.employeeName).trim().toLowerCase() : undefined;
    const normalizedEmployeeId = normalizeEmployeeId(r.employeeId);
    const id = normalizedEmployeeId ?? String(r.employeeId ?? r.employeeName ?? '');
    const basic = Number(salaryByEmployeeId.get(normalizedEmployeeId ?? String(r.employeeId ?? '')) ?? 0) || undefined;
    const computed = Number(computeOfficeTimeDeduction(r.checkInTime as any, r.checkOutTime as any, basic, r.status).deductionAmount ?? 0);
    const storedDeduction = Number(r.deductionAmount ?? 0);
    const value = storedDeduction > 0 || !r.checkInTime && !r.checkOutTime ? storedDeduction : computed;
    map[id] = (map[id] ?? 0) + value;
    rowTotalsByKey[id] = (rowTotalsByKey[id] ?? 0) + value;

    let uid: string | undefined;
    if (typeof r.employeeId === 'string') {
      uid = userIdByEmployeeId.get(r.employeeId);
      if (!uid && normalizedEmployeeId) uid = userIdByEmployeeNumeric.get(normalizedEmployeeId);
    }
    if (!uid && normalizedName) uid = userIdByName.get(normalizedName);
    if (uid) {
      map[uid] = (map[uid] ?? 0) + value;
    }
    const status = String(r.status ?? '').trim().toLowerCase();
    if (status === 'partial') {
      const targetUid = uid ?? (normalizedEmployeeId ? userIdByEmployeeNumeric.get(normalizedEmployeeId) : undefined);
      if (targetUid) leaveAdjustmentsByUser[targetUid] = (leaveAdjustmentsByUser[targetUid] ?? 0) + 0.5;
    }
  }

  const totalsByUser: Record<string, number> = {};
  for (const u of users) {
    totalsByUser[u.id] = Number(map[u.id] ?? 0);
  }
  const totalSum = Object.values(rowTotalsByKey).reduce((s, v) => s + Number(v ?? 0), 0);

  console.log('map', map);
  console.log('rowTotalsByKey', rowTotalsByKey);
  console.log('totalsByUser', totalsByUser);
  console.log('totalSum', totalSum);
  console.log('leaveAdjustmentsByUser', leaveAdjustmentsByUser);

  await prisma.$disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
