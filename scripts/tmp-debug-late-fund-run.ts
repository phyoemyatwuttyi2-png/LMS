import { PrismaClient } from '@prisma/client';
import computeOfficeTimeDeduction from '../src/lib/officeTime';

const prisma = new PrismaClient();

function normalizeEmployeeId(value: unknown): string | null {
  const raw = value == null ? '' : String(value).trim();
  if (!raw) return null;
  const numeric = raw.replace(/[^0-9]/g, '');
  return numeric ? String(Number(numeric)) : raw;
}

async function main() {
  const argv = Object.fromEntries(process.argv.slice(2).map((arg) => {
    const [k, v] = arg.split('=');
    return [k.replace(/^--/, ''), v];
  }));

  const startDate = argv.startDate ?? new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toISOString().slice(0,10);
  const endDate = argv.endDate ?? new Date(new Date().getFullYear(), new Date().getMonth(), 0).toISOString().slice(0,10);
  const rawEmployeeIds = (argv.employeeIds || '').split(',').map((s) => s.trim()).filter(Boolean);
  const employeeNames = (argv.employeeNames || '').split(',').map((s) => s.trim()).filter(Boolean);
  const userIds = (argv.userIds || '').split(',').map((s) => s.trim()).filter(Boolean);

  console.log('debug: params', { startDate, endDate, rawEmployeeIds, employeeNames, userIds });
  const gte = new Date(`${startDate}T00:00:00.000Z`);
  const lte = new Date(`${endDate}T23:59:59.999Z`);

  // Fetch users
  const usersFromIds = userIds.length
    ? await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, employeeId: true, name: true, basicSalary: true } })
    : [];

  const normalizedEmployeeIds = Array.from(new Set(rawEmployeeIds.map(normalizeEmployeeId).filter(Boolean) as string[]));
  const usersByEmpOrName = await prisma.user.findMany({
    where: {
      OR: [
        ...(rawEmployeeIds.length ? [{ employeeId: { in: rawEmployeeIds } }] : []),
        ...(normalizedEmployeeIds.length ? [{ employeeId: { in: normalizedEmployeeIds } }] : []),
        ...(employeeNames.length ? employeeNames.map((name) => ({ name: { contains: String(name).trim(), mode: 'insensitive' } })) : []),
      ],
    },
    select: { id: true, employeeId: true, name: true, basicSalary: true },
  });

  const users = Array.from(new Map([...usersFromIds, ...usersByEmpOrName].map((u) => [u.id, u])).values());
  console.log('debug: matched users count', users.length);

  // Build attendance OR
  const attendanceWhereOr: any[] = [];
  if (normalizedEmployeeIds.length) {
    attendanceWhereOr.push({ employeeId: { in: normalizedEmployeeIds } });
    attendanceWhereOr.push({ employeeId: { in: rawEmployeeIds } });
  }
  if (employeeNames.length) attendanceWhereOr.push(...employeeNames.map((name) => ({ employeeName: { contains: name, mode: 'insensitive' } })));

  if (!attendanceWhereOr.length) {
    console.log('no attendance filters to run');
    await prisma.$disconnect();
    return;
  }

  const rows = await prisma.fingerprintAttendanceRecord.findMany({
    where: { OR: attendanceWhereOr, date: { gte, lte } },
    select: { employeeId: true, employeeName: true, checkInTime: true, checkOutTime: true, status: true, deductionAmount: true, date: true },
  });

  console.log('debug: attendance rows found', rows.length);
  if (rows.length > 0) console.log('sample row', rows[0]);

  const salaryByEmployeeId = new Map<string, number | undefined>();
  const userIdByEmployeeId = new Map<string, string>();
  const userIdByEmployeeNumeric = new Map<string, string>();
  const userIdByName = new Map<string, string>();

  for (const user of users) {
    if (user.employeeId) {
      const rawId = String(user.employeeId);
      const normalized = normalizeEmployeeId(rawId);
      if (normalized) {
        salaryByEmployeeId.set(normalized, user.basicSalary ?? undefined);
        userIdByEmployeeNumeric.set(normalized, user.id);
      }
      userIdByEmployeeId.set(rawId, user.id);
      salaryByEmployeeId.set(rawId, user.basicSalary ?? undefined);
    }
    if (user.name) userIdByName.set(String(user.name).trim().toLowerCase(), user.id);
  }

  // build leave set from approved leave requests overlapping period
  const userIdsForLeave = users.map((u) => u.id).filter(Boolean);
  const leaveSet = new Set<string>();
  if (userIdsForLeave.length) {
    const leaveRequests = await prisma.leaveRequest.findMany({
      where: { userId: { in: userIdsForLeave }, status: 'APPROVED', AND: [{ startDate: { lte } }, { endDate: { gte } }] },
      select: { userId: true, startDate: true, endDate: true },
    });
    for (const lr of leaveRequests) {
      const start = new Date(lr.startDate);
      const end = new Date(lr.endDate);
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        leaveSet.add(`${lr.userId}:${d.toISOString().slice(0, 10)}`);
      }
    }
  }

  const map: Record<string, number> = {};
  for (const r of rows) {
    const normalizedName = r.employeeName ? String(r.employeeName).trim().toLowerCase() : undefined;
    const normalizedEmployeeId = normalizeEmployeeId(r.employeeId);
    const id = normalizedEmployeeId ?? String(r.employeeId ?? r.employeeName ?? '');
    const basic = Number(salaryByEmployeeId.get(normalizedEmployeeId ?? String(r.employeeId ?? '')) ?? 0) || undefined;
    let value = Number(r.deductionAmount ?? 0);
    const shouldRecompute = (r.deductionAmount == null || r.deductionAmount === 0) && (r.checkInTime || r.checkOutTime);
    if (shouldRecompute) {
      const computed = computeOfficeTimeDeduction(r.checkInTime as any, r.checkOutTime as any, basic, r.status);
      value = Number((computed as any).deductionAmount ?? (computed as any).totalMonetaryDeduction ?? 0);
    }
    map[id] = (map[id] ?? 0) + value;

    let uid: string | undefined;
    if (typeof r.employeeId === 'string') {
      uid = userIdByEmployeeId.get(r.employeeId);
      if (!uid && normalizedEmployeeId) uid = userIdByEmployeeNumeric.get(normalizedEmployeeId);
    }
    if (!uid && normalizedName) uid = userIdByName.get(normalizedName);
    if (uid) {
      const dateKey = r.date ? `${uid}:${new Date(r.date).toISOString().slice(0, 10)}` : undefined;
      if (dateKey && leaveSet.has(dateKey)) {
        map[uid] = map[uid] ?? 0;
      } else {
        map[uid] = (map[uid] ?? 0) + value;
      }
    }
  }

  const totalsByUser: Record<string, number> = {};
  for (const u of users) totalsByUser[u.id] = Number(map[u.id] ?? 0);
  const totalSum = Object.values(totalsByUser).reduce((s, v) => s + v, 0) || Object.values(map).reduce((s, v) => s + Number(v ?? 0), 0);

  console.log('debug: totalsByUser', totalsByUser);
  console.log('debug: totalSum', totalSum);
  console.log('debug: raw map sample keys', Object.keys(map).slice(0, 10));

  await prisma.$disconnect();
}

main().catch((err) => { console.error(err); process.exit(1); });
