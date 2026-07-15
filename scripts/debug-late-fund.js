const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  const employeeId = process.env.EMP_ID || '18';
  const start = process.env.START || '2026-04-27';
  const end = process.env.END || '2026-05-27';
  const gte = new Date(`${start}T00:00:00.000Z`);
  const lte = new Date(`${end}T23:59:59.999Z`);

  console.log('Querying deductions for', employeeId, start, end);
  const rows = await prisma.fingerprintAttendanceRecord.findMany({
    where: { employeeId: employeeId, date: { gte, lte } },
    select: { employeeId: true, employeeName: true, date: true, deductionAmount: true },
    orderBy: { date: 'asc' },
  });
  console.log('Found rows:', rows.length);
  let sum = 0;
  // helper to parse HH:MM or numeric times
  function parseTimeToMinutes(value) {
    if (!value) return null;
    const s = String(value).trim();
    if (!s) return null;
    if (s === '00:00' || s === '0:00' || s === '0000') return null;
    const parts = s.split(/[:.\s]+/).filter(Boolean);
    if (parts.length >= 2) {
      const h = Number(parts[0]);
      const m = Number(parts[1]);
      if (!Number.isNaN(h) && !Number.isNaN(m)) return h * 60 + m;
    }
    const numeric = Number(s.replace(/[^0-9]/g, ""));
    if (!Number.isNaN(numeric)) {
      if (numeric <= 59) return numeric;
      const h = Math.floor(numeric / 100);
      const m = numeric % 100;
      return h * 60 + m;
    }
    return null;
  }

  // deduction tiers
  function deductionForMinutes(minutes) {
    if (minutes < 4) return 0;
    if (minutes <= 9) return 1000;
    if (minutes <= 14) return 2000;
    if (minutes <= 29) return 3000;
    return 'HALF_DAY';
  }

  // need basic salary to compute half-day; fetch user basicSalary
  const user = await prisma.user.findUnique({ where: { employeeId: employeeId }, select: { basicSalary: true } });
  const basicSalary = Number(user?.basicSalary ?? 0);
  const dailyRate = basicSalary > 0 ? basicSalary / 30 : 0;

  for (const r of rows) {
    const stored = Number(r.deductionAmount ?? 0);
    let value = stored;
    if (!value) {
      // read checkIn/checkOut from another table? Try to fetch record with times
      const rec = await prisma.fingerprintAttendanceRecord.findFirst({ where: { employeeId: employeeId, date: r.date }, select: { checkInTime: true, checkOutTime: true } });
      const inMin = parseTimeToMinutes(rec?.checkInTime);
      const outMin = parseTimeToMinutes(rec?.checkOutTime);
      let arrivalDeduction = 0;
      let departureDeduction = 0;
      if (inMin !== null) {
        const startMinutes = 8 * 60 + 30;
        const arrivalMinutesLate = Math.max(0, inMin - startMinutes);
        const ad = deductionForMinutes(arrivalMinutesLate);
        arrivalDeduction = ad === 'HALF_DAY' ? Math.round(dailyRate / 2) : ad;
      }
      if (outMin !== null) {
        const endMinutes = 17 * 60 + 30;
        const departureMinutesEarly = Math.max(0, endMinutes - outMin);
        const dd = deductionForMinutes(departureMinutesEarly);
        departureDeduction = dd === 'HALF_DAY' ? Math.round(dailyRate / 2) : dd;
      }
      value = arrivalDeduction + departureDeduction;
    }
    console.log(r.date.toISOString(), 'stored=', r.deductionAmount, 'computed=', value);
    sum += Number(value ?? 0);
  }
  console.log('SUM deductionAmount =', sum);
  await prisma.$disconnect();
}

run().catch((e) => { console.error(e); process.exit(1); });
