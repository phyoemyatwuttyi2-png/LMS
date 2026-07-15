const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
function normalizeEmployeeId(value) {
  const raw = value == null ? '' : String(value).trim();
  if (!raw) return null;
  const numeric = raw.replace(/[^0-9]/g, '');
  return numeric ? String(Number(numeric)) : raw;
}
(async () => {
  try {
    const employeeIds = ['18'];
    const employeeNames = ['chan myae mg'];
    const startDate = '2026-04-27';
    const endDate = '2026-05-27';
    const gte = new Date(`${startDate}T00:00:00.000Z`);
    const lte = new Date(`${endDate}T23:59:59.999Z`);
    const rawEmployeeIds = employeeIds.map((id) => String(id).trim()).filter(Boolean);
    const normalizedEmployeeIds = Array.from(new Set(rawEmployeeIds.map(normalizeEmployeeId).filter(Boolean)));
    const exactEmployeeIds = Array.from(new Set([...rawEmployeeIds, ...normalizedEmployeeIds]));
    const attendanceWhereOr = [];
    if (exactEmployeeIds.length) {
      attendanceWhereOr.push({ employeeId: { in: exactEmployeeIds } });
    }
    if (employeeNames.length) {
      attendanceWhereOr.push(...employeeNames.map((name) => ({ employeeName: { contains: String(name).trim() } })));
    }
    console.log('attendanceWhereOr', attendanceWhereOr);
    const rows = await prisma.fingerprintAttendanceRecord.findMany({
      where: { OR: attendanceWhereOr, date: { gte, lte } },
      select: { employeeId: true, employeeName: true, date: true, deductionAmount: true, checkInTime: true, checkOutTime: true, status: true },
      orderBy: [{ date: 'asc' }, { employeeId: 'asc' }],
    });
    console.log('rows', rows.length);
    rows.forEach((r) => console.log(r.employeeId, r.employeeName, r.date.toISOString().slice(0,10), r.deductionAmount, r.checkInTime, r.checkOutTime, r.status));
    const sum = rows.reduce((s, r) => s + Number(r.deductionAmount ?? 0), 0);
    console.log('sumStored', sum);
  } catch (err) {
    console.error(err);
  } finally {
    await prisma.$disconnect();
  }
})();
