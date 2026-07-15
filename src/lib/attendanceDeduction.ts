export type AttendanceDeductionResult = {
  arrivalMinutesLate: number | null;
  arrivalDeduction: number | 'HALF_DAY' | null;
  arrivalDeductionAmount: number;
  departureMinutesEarly: number | null;
  departureDeduction: number | 'HALF_DAY' | null;
  departureDeductionAmount: number;
  totalMonetaryDeduction: number;
  isHalfDay: boolean;
  halfDayDeduction: number;
  deductionAmount: number;
};

const OFFICE_START = { hours: 8, minutes: 30 };
const OFFICE_END = { hours: 17, minutes: 30 };

function toMinutesSinceMidnight(hours: number, minutes: number) {
  return hours * 60 + minutes;
}

function parseTimeToMinutes(value: Date | string | null | undefined): number | null {
  if (!value) return null;
  if (value instanceof Date) {
    const minutes = value.getHours() * 60 + value.getMinutes();
    if (minutes === 0) return null;
    return minutes;
  }
  const s = String(value).trim();
  if (!s) return null;
  if (s === "00:00" || s === "0:00" || s === "0000") return null;
  const parts = s.split(/[:\.\s]+/).filter(Boolean);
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

function deductionForMinutes(minutes: number): number | 'HALF_DAY' {
  if (minutes < 4) return 0;
  if (minutes <= 9) return 1000;
  if (minutes <= 14) return 2000;
  if (minutes <= 29) return 3000;
  return 'HALF_DAY';
}

function getDailyRate(basicSalary: number, daysInMonth = 30) {
  if (!Number.isFinite(basicSalary) || basicSalary <= 0) return 0;
  return basicSalary / daysInMonth;
}

export function computeAttendanceDeduction(
  checkIn: Date | string | null | undefined,
  checkOut: Date | string | null | undefined,
  basicSalary?: number,
  status?: string | null
): AttendanceDeductionResult {
  const startMinutes = toMinutesSinceMidnight(OFFICE_START.hours, OFFICE_START.minutes);
  const endMinutes = toMinutesSinceMidnight(OFFICE_END.hours, OFFICE_END.minutes);

  const inMin = parseTimeToMinutes(checkIn);
  const outMin = parseTimeToMinutes(checkOut);

  let arrivalMinutesLate: number | null = null;
  let arrivalDeduction: number | 'HALF_DAY' | null = null;
  let departureMinutesEarly: number | null = null;
  let departureDeduction: number | 'HALF_DAY' | null = null;

  if (inMin !== null) {
    arrivalMinutesLate = Math.max(0, inMin - startMinutes);
    arrivalDeduction = deductionForMinutes(arrivalMinutesLate);
  }

  if (outMin !== null) {
    departureMinutesEarly = Math.max(0, endMinutes - outMin);
    departureDeduction = deductionForMinutes(departureMinutesEarly);
  }

  const isZeroCheckIn = checkIn === "00:00" || checkIn === "0:00" || checkIn === "0000"
    || (checkIn instanceof Date && checkIn.getHours() === 0 && checkIn.getMinutes() === 0);
  const isZeroCheckOut = checkOut === "00:00" || checkOut === "0:00" || checkOut === "0000"
    || (checkOut instanceof Date && checkOut.getHours() === 0 && checkOut.getMinutes() === 0);
  const isPartial = (inMin !== null && outMin === null) || (inMin === null && outMin !== null) || String(status ?? "").trim().toLowerCase() === "partial";
  const isHalfDay = arrivalDeduction === 'HALF_DAY' || departureDeduction === 'HALF_DAY' || isPartial || isZeroCheckIn || isZeroCheckOut;

  const safeBasicSalary = Number.isFinite(basicSalary) ? basicSalary as number : undefined;
  const arrivalDeductionAmount = typeof arrivalDeduction === "number"
    ? arrivalDeduction
    : (safeBasicSalary && safeBasicSalary > 0 ? Math.round(getDailyRate(safeBasicSalary) / 2) : 0);
  const departureDeductionAmount = typeof departureDeduction === "number"
    ? departureDeduction
    : (safeBasicSalary && safeBasicSalary > 0 ? Math.round(getDailyRate(safeBasicSalary) / 2) : 0);

  const fixedDeduction = (typeof arrivalDeduction === "number" ? arrivalDeductionAmount : 0) + (typeof departureDeduction === "number" ? departureDeductionAmount : 0);
  const halfDayDeduction = safeBasicSalary && safeBasicSalary > 0 ? Math.round(getDailyRate(safeBasicSalary) / 2) : 0;
  const totalMonetaryDeduction = isHalfDay ? fixedDeduction + halfDayDeduction : fixedDeduction;

  return {
    arrivalMinutesLate,
    arrivalDeduction,
    arrivalDeductionAmount,
    departureMinutesEarly,
    departureDeduction,
    departureDeductionAmount,
    totalMonetaryDeduction,
    isHalfDay,
    halfDayDeduction,
    deductionAmount: totalMonetaryDeduction,
  };
}

export function calculateAttendanceDeductionTotal(
  records: Array<{
    checkInTime?: Date | string | null;
    checkOutTime?: Date | string | null;
    basicSalary?: number;
    status?: string | null;
  }>
): number {
  return records.reduce((sum, record) => {
    const result = computeAttendanceDeduction(record.checkInTime, record.checkOutTime, record.basicSalary, record.status);
    return sum + result.deductionAmount;
  }, 0);
}
