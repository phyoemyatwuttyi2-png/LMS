import { computeAttendanceDeduction } from "./attendanceDeduction";

export type DeductionResult = {
  arrivalMinutesLate: number | null;
  arrivalDeduction: number | 'HALF_DAY' | null;
  arrivalDeductionAmount: number;
  departureMinutesEarly: number | null;
  departureDeduction: number | 'HALF_DAY' | null;
  departureDeductionAmount: number;
  totalMonetaryDeduction: number;
  isHalfDay: boolean;
  halfDayDeduction: number;
  deductionAmount?: number;
};

export function computeOfficeTimeDeduction(
  checkIn: Date | string | null | undefined,
  checkOut: Date | string | null | undefined,
  basicSalary?: number,
  status?: string | null
): DeductionResult {
  return computeAttendanceDeduction(checkIn, checkOut, basicSalary, status);
}

export default computeOfficeTimeDeduction;
