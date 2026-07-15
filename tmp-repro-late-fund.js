const { PrismaClient } = require('@prisma/client');
const computeOfficeTimeDeduction = require('./src/lib/officeTime').default;
const prisma = new PrismaClient();
(async () => {
  const employeeIds = ['MG-0018'];
  const employeeNames = ['Chan Myae Mg'];
  const userIds = ['cmr6imw2w000jfejqc5g7h1cu'];
  const startDate = '2026-04-27';
  const endDate = '2026-05-27';
  const gte = new Date(`${startDate}T00:00:00.000Z`);
  const lte = new Date(`${endDate}T23:59:59.999Z`);
  const attendanceWhereOr = [];
  attendanceWhereOr.push({ employeeId: { in: employeeIds } });
  attendanceWhereOr.push(...employeeNames.map((name) => ({ employeeName: { equals: String(name).trim(), mode: 'insensitive' } })));
  const users = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, employeeId: true, name: true, basicSalary: true } });
  const empIdsFromUsers = users.map((u) => u.employeeId).filter(Boolean);
  const namesFromUsers = users.map((u) => u.name).filter(Boolean);
  if (empIdsFromUsers.length) attendanceWhereOr.push({ employeeId: { in: empIdsFromUsers } });
  if (namesFromUsers.length) attendanceWhereOr.push(...namesFromUsers.map((name) => ({ employeeName: { equals: String(name).trim(), mode: 'insensitive' } })));
  const usersByEmpOrName = await prisma.user.findMany({ where: { OR: [ ...(employeeIds.length ? [{ employeeId: { in: employeeIds } }] : []), ...(employeeNames.length ? employeeNames.map((name) => ({ name: { equals: String(name).trim(), mode: 'insensitive' } })) : []), ], }, select: { id: true, employeeId: true, name: true, basicSalary: true }, });
  const allUsers = [...users, ...usersByEmpOrName];
  const userMap = new Map(allUsers.map((u) => [u.id, u]));
  const dedupUsers = Array.from(userMap.values());
  console.log('dedupUsers', dedupUsers);
  const rows = await prisma.fingerprintAttendanceRecord.findMany({ where: { OR: attendanceWhereOr, date: { gte, lte } }, select: { employeeId: true, employeeName: true, checkInTime: true, checkOutTime: true, status: true, deductionAmount: true }, });
  console.log('rows found', rows.length, rows);
  const salaryByEmployeeId = new Map(dedupUsers.map((u) => [u.employeeId, u.basicSalary]));
  const userIdByEmployeeId = new Map(dedupUsers.filter((u) => u.employeeId).map((u) => [u.employeeId, u.id]));
  const userIdByName = new Map(dedupUsers.filter((u) => u.name).map((u) => [String(u.name).trim().toLowerCase(), u.id]));
  const map = {};
  for (const r of rows) {
    const normalizedName = r.employeeName ? String(r.employeeName).trim().toLowerCase() : undefined;
    const id = r.employeeId ?? String(r.employeeName ?? '');
    const basic = Number(salaryByEmployeeId.get(r.employeeId ?? '') ?? 0) || undefined;
    let value = Number(r.deductionAmount ?? 0);
    const shouldRecompute = (r.deductionAmount == null || r.deductionAmount === 0) && (r.checkInTime || r.checkOutTime);
    if (shouldRecompute) {
      const computed = computeOfficeTimeDeduction(r.checkInTime, r.checkOutTime, basic, r.status);
      value = Number(computed.deductionAmount ?? computed.totalMonetaryDeduction ?? 0);
      console.log('recomputed', r.employeeId, r.employeeName, computed);
    }
    map[id] = (map[id] ?? 0) + value;
    if (r.employeeId && userIdByEmployeeId.has(r.employeeId)) {
      const uid = userIdByEmployeeId.get(r.employeeId);
      map[uid] = (map[uid] ?? 0) + value;
    }
    if (normalizedName && userIdByName.has(normalizedName)) {
      const uid2 = userIdByName.get(normalizedName);
      map[uid2] = (map[uid2] ?? 0) + value;
    }
  }
  console.log('map', map);
  const totalsByUser = {};
  for (const u of dedupUsers) { totalsByUser[u.id] = Number(map[u.id] ?? 0); }
  console.log('totalsByUser', totalsByUser);
  console.log('totalSum', Object.values(totalsByUser).reduce((s, v) => s + v, 0));
  await prisma.$disconnect();
})();
