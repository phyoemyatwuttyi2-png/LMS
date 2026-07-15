const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const employeeIds = ['MG-0018'];
const employeeNames = ['Chan Myae Mg'];
const userIds = ['cmr6imw2w000jfejqc5g7h1cu'];
const startDate = '2026-04-27';
const endDate = '2026-05-27';
(async () => {
  try {
    const gte = new Date(`${startDate}T00:00:00.000Z`);
    const lte = new Date(`${endDate}T23:59:59.999Z`);
    const attendanceWhereOr = [];
    const numericEmployeeIds = employeeIds.map((id) => String(id).trim()).filter(Boolean);
    if (numericEmployeeIds.length) {
      attendanceWhereOr.push({ employeeId: { in: numericEmployeeIds } });
      const numericSuffixes = numericEmployeeIds.map((id) => String(id).replace(/[^0-9]/g, '')).filter((id) => id.length > 0);
      if (numericSuffixes.length) attendanceWhereOr.push({ employeeId: { in: numericSuffixes } });
    }
    if (employeeNames.length) {
      attendanceWhereOr.push(...employeeNames.map((name) => ({ employeeName: { equals: String(name).trim(), mode: 'insensitive' } })));
    }
    const users = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, employeeId: true, name: true, basicSalary: true } });
    console.log('users', users);
    const empIdsFromUsers = users.map((u) => u.employeeId).filter(Boolean);
    const namesFromUsers = users.map((u) => u.name).filter(Boolean);
    if (empIdsFromUsers.length) {
      attendanceWhereOr.push({ employeeId: { in: empIdsFromUsers } });
      const numericSuffixesFromUsers = empIdsFromUsers.map((id) => String(id).replace(/[^0-9]/g, '')).filter((id) => id.length > 0);
      if (numericSuffixesFromUsers.length) attendanceWhereOr.push({ employeeId: { in: numericSuffixesFromUsers } });
    }
    if (namesFromUsers.length) {
      attendanceWhereOr.push(...namesFromUsers.map((name) => ({ employeeName: { equals: String(name).trim(), mode: 'insensitive' } })));
    }
    console.log('attendanceWhereOr', JSON.stringify(attendanceWhereOr, null, 2));
    const rows = await prisma.fingerprintAttendanceRecord.findMany({ where: { OR: attendanceWhereOr, date: { gte, lte } }, select: { employeeId: true, employeeName: true, date: true, deductionAmount: true, checkInTime: true, checkOutTime: true, status: true }, orderBy: { date: 'asc' } });
    console.log('rows', rows.length);
    rows.forEach((r) => console.log(JSON.stringify(r)));
  } catch (err) {
    console.error(err);
  } finally {
    await prisma.$disconnect();
  }
})();
