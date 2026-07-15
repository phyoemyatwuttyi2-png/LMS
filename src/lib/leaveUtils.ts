import { differenceInCalendarDays } from "date-fns";
import { prisma } from "@/lib/prisma";
import {
  calculateAnnualLeaveEntitlement,
  calculateBereavementLeaveEntitlement,
  calculateCasualLeaveEntitlement,
  calculateExaminationLeaveEntitlement,
  calculateExtendedMedicalLeaveLimit,
  calculateMarriageLeaveEntitlement,
  calculateMaternityLeaveEntitlement,
  calculateMedicalLeaveLimit,
  calculateYearsOfService,
  getDeductionLeaveType,
  getLeaveTypesForBalance,
  getPositionLeaveEntitlement,
  isMaternityLeavePaid,
  isPermanentEmployee,
  requiresMedicalCertificate,
  resolveMaternityFlags,
  syncLeaveBalancesForUser,
  normalizePolicyTargetRole,
} from "@/lib/leaveEntitlements";

export {
  getApplicableLeaveTypes,
  getDeductionLeaveType,
  getLeaveTypesForBalance,
  requiresMedicalCertificate,
  resolveMaternityFlags,
} from "@/lib/leaveEntitlements";

export function getMonthlyLeaveEntitlement(leaveType: string, joinDate: Date | null, referenceDate: Date = new Date()): number {
  if (!joinDate) return 0;
  switch (leaveType) {
    case "ANNUAL":
      return calculateAnnualLeaveEntitlement(joinDate, referenceDate) / 12;
    case "CASUAL":
    case "EMERGENCY":
      return calculateCasualLeaveEntitlement(joinDate, referenceDate) / 12;
    default:
      return 0;
  }
}

export async function calculateAvailablePaidLeaveDays({
  userId,
  leaveType,
  joinDate,
  startDate,
  endDate,
  isHalfDay,
  startHalf,
  endHalf,
  balanceRemaining,
}: {
  userId: string;
  leaveType: string;
  joinDate: Date | null;
  startDate: Date;
  endDate: Date;
  isHalfDay: boolean;
  startHalf?: "AM" | "PM" | null;
  endHalf?: "AM" | "PM" | null;
  balanceRemaining: number;
}): Promise<number> {
  const totalDays = await calculateBusinessDays(startDate, endDate, isHalfDay, startHalf, endHalf);
  if (totalDays <= 0) return 0;

  const isMonthlyEligible = ["ANNUAL", "CASUAL", "EMERGENCY"].includes(leaveType);
  if (!isMonthlyEligible || !joinDate) {
    return Math.min(totalDays, balanceRemaining);
  }

  const monthlyEntitlement = getMonthlyLeaveEntitlement(leaveType, joinDate, endDate);
  if (monthlyEntitlement <= 0) {
    return Math.min(totalDays, balanceRemaining);
  }

  const leaveTypesToCount = getLeaveTypesForBalance(leaveType);
  const requestSegments = splitDateRangeByMonth(startDate, endDate);
  const monthStart = new Date(requestSegments[0].startDate.getFullYear(), requestSegments[0].startDate.getMonth(), 1);
  const lastSegment = requestSegments[requestSegments.length - 1];
  const monthEnd = new Date(lastSegment.endDate.getFullYear(), lastSegment.endDate.getMonth() + 1, 0);

  const approvedLeave = (await prisma.leaveRequest.findMany({
    where: {
      userId,
      status: "APPROVED",
      leaveType: { in: leaveTypesToCount },
      startDate: { lte: monthEnd },
      endDate: { gte: monthStart },
    },
    select: { startDate: true, endDate: true },
  })) ?? [];

  let availablePaid = 0;

  for (let index = 0; index < requestSegments.length; index += 1) {
    const requestSegment = requestSegments[index];
    const monthSegmentStart = new Date(requestSegment.startDate.getFullYear(), requestSegment.startDate.getMonth(), 1);
    const monthSegmentEnd = new Date(requestSegment.startDate.getFullYear(), requestSegment.startDate.getMonth() + 1, 0);
    const segmentIsFirst = index === 0;
    const segmentIsLast = index === requestSegments.length - 1;

    const segmentDays = await calculateBusinessDays(
      requestSegment.startDate,
      requestSegment.endDate,
      segmentIsFirst ? isHalfDay : false,
      segmentIsFirst ? startHalf : null,
      segmentIsLast ? endHalf : null,
    );

    if (segmentDays <= 0) continue;

    let usedDays = 0;
    for (const approved of approvedLeave) {
      usedDays += await calculateBusinessDaysInPeriod(
        approved.startDate,
        approved.endDate,
        monthSegmentStart,
        monthSegmentEnd,
      );
    }

    const monthlyEntitlement = getMonthlyLeaveEntitlement(leaveType, joinDate, requestSegment.endDate);
    const availableThisMonth = Math.max(0, monthlyEntitlement - usedDays);
    availablePaid += Math.min(segmentDays, availableThisMonth);
  }

  availablePaid = roundDownToHalfDay(availablePaid);
  return Math.min(availablePaid, balanceRemaining);
}

export function roundDownToHalfDay(value: number) {
  return Math.max(0, Math.floor(value * 2) / 2);
}

export function isGregorianPublicHoliday(date: Date): boolean {
  const month = date.getMonth() + 1; // 1-indexed
  const day = date.getDate();
  const NATIONAL_HOLIDAYS = [
    { month: 1, day: 1 },
    { month: 1, day: 4 },
    { month: 2, day: 12 },
    { month: 3, day: 2 },
    { month: 3, day: 27 },
    { month: 5, day: 1 },
    { month: 7, day: 19 },
    { month: 12, day: 10 },
  ];
  return NATIONAL_HOLIDAYS.some((h) => h.month === month && h.day === day);
}

export async function isHoliday(date: Date): Promise<boolean> {
  if (isGregorianPublicHoliday(date)) return true;
  const dbHoliday = await prisma.companyHoliday.findUnique({
    where: { date: new Date(date.getFullYear(), date.getMonth(), date.getDate()) },
  });
  return !!dbHoliday;
}

function normalizeDate(date: Date): Date {
  const normalized = new Date(date);
  normalized.setHours(0, 0, 0, 0);
  return normalized;
}

async function countAdjacentNonWorkingDays(date: Date, direction: "before" | "after"): Promise<number> {
  const cursor = normalizeDate(date);
  let current = new Date(cursor);
  let count = 0;

  while (true) {
    current.setDate(direction === "before" ? current.getDate() - 1 : current.getDate() + 1);
    const candidate = normalizeDate(current);
    const dayOfWeek = candidate.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    if (!isWeekend) {
      const holiday = await isHoliday(candidate);
      if (!holiday) break;
    }
    count += 1;
  }

  return count;
}

async function extendEndDateThroughNonWorkingDays(endDate: Date): Promise<Date> {
  const normalized = normalizeDate(endDate);
  const next = new Date(normalized);

  while (true) {
    next.setDate(next.getDate() + 1);
    if (await isHolidayOrWeekend(next)) {
      normalized.setDate(normalized.getDate() + 1);
      continue;
    }
    break;
  }

  return normalized;
}

export async function calculateBusinessDays(
  startDate: Date,
  endDate: Date,
  isHalfDay: boolean,
  startHalf?: "AM" | "PM" | null,
  endHalf?: "AM" | "PM" | null
): Promise<number> {
  if (endDate < startDate) {
    throw new Error("endDate must be on or after startDate");
  }
  startHalf = startHalf ?? null;
  endHalf = endHalf ?? null;

  const normalizedStart = normalizeDate(startDate);
  const normalizedEnd = normalizeDate(endDate);

  let businessDays = 0;
  const current = new Date(normalizedStart);
  while (current <= normalizedEnd) {
    const dayOfWeek = current.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    if (!isWeekend) {
      const holiday = await isHoliday(current);
      if (!holiday) businessDays++;
    }
    current.setDate(current.getDate() + 1);
  }

  const extendedEnd = await extendEndDateThroughNonWorkingDays(normalizedEnd);

  if (normalizedStart.toDateString() === normalizedEnd.toDateString()) {
    const calendarDays = differenceInCalendarDays(extendedEnd, normalizedStart) + 1;
    if (isHalfDay || startHalf || endHalf) {
      let adjusted = calendarDays;
      if (startHalf === "PM") adjusted -= 0.5;
      if (endHalf === "AM") adjusted -= 0.5;
      if (adjusted < 0) adjusted = 0;
      return adjusted;
    }
    return calendarDays;
  }

  const calendarDays = differenceInCalendarDays(extendedEnd, normalizedStart) + 1;
  let adjusted = calendarDays;
  if (startHalf === "PM") adjusted -= 0.5;
  if (endHalf === "AM") adjusted -= 0.5;
  if (adjusted < 0) adjusted = 0;
  return adjusted;
}

export function isWeekend(date: Date) {
  const dayOfWeek = date.getDay();
  return dayOfWeek === 0 || dayOfWeek === 6;
}

export async function isHolidayOrWeekend(date: Date): Promise<boolean> {
  if (isWeekend(date)) return true;
  return await isHoliday(date);
}

export async function countCarryoverDays(endDate: Date): Promise<number> {
  const nextDate = new Date(endDate);
  nextDate.setDate(nextDate.getDate() + 1);

  let count = 0;
  while (await isHolidayOrWeekend(nextDate)) {
    count += 1;
    nextDate.setDate(nextDate.getDate() + 1);
  }

  return count;
}

export async function countCarryoverDaysInPeriod(
  endDate: Date,
  periodStart: Date,
  periodEnd: Date
): Promise<number> {
  const nextDate = new Date(endDate);
  nextDate.setDate(nextDate.getDate() + 1);

  let count = 0;
  while (await isHolidayOrWeekend(nextDate)) {
    if (nextDate >= periodStart && nextDate <= periodEnd) {
      count += 1;
    }
    nextDate.setDate(nextDate.getDate() + 1);
  }

  return count;
}

export async function calculateBusinessDaysInPeriod(
  startDate: Date,
  endDate: Date,
  periodStart: Date,
  periodEnd: Date,
  startHalf?: "AM" | "PM" | null,
  endHalf?: "AM" | "PM" | null
): Promise<number> {
  const effectiveStart = startDate > periodStart ? startDate : periodStart;
  const effectiveEnd = endDate < periodEnd ? endDate : periodEnd;
  if (effectiveEnd < effectiveStart) return 0;

  const useStartHalf = effectiveStart.getTime() === startDate.getTime() ? startHalf : undefined;
  const useEndHalf = effectiveEnd.getTime() === endDate.getTime() ? endHalf : undefined;

  return calculateBusinessDays(effectiveStart, effectiveEnd, false, useStartHalf, useEndHalf);
}

export function splitDateRangeByMonth(startDate: Date, endDate: Date) {
  const segments: Array<{ startDate: Date; endDate: Date }> = [];
  let current = new Date(startDate.getFullYear(), startDate.getMonth(), 1);

  while (current <= endDate) {
    const monthStart = new Date(current.getFullYear(), current.getMonth(), 1);
    const monthEnd = new Date(current.getFullYear(), current.getMonth() + 1, 0);
    const segmentStart = startDate > monthStart ? startDate : monthStart;
    const segmentEnd = endDate < monthEnd ? endDate : monthEnd;
    segments.push({ startDate: new Date(segmentStart), endDate: new Date(segmentEnd) });
    current.setMonth(current.getMonth() + 1);
  }

  return segments;
}

function buildMonthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function calculateCalendarDaysForRange(
  startDate: Date,
  endDate: Date,
  startHalf?: "AM" | "PM" | null,
  endHalf?: "AM" | "PM" | null,
): number {
  if (endDate < startDate) return 0;

  const normalizedStart = normalizeDate(startDate);
  const normalizedEnd = normalizeDate(endDate);
  const calendarDays = differenceInCalendarDays(normalizedEnd, normalizedStart) + 1;

  let adjusted = calendarDays;
  if (startHalf === "PM") adjusted -= 0.5;
  if (endHalf === "AM") adjusted -= 0.5;
  if (adjusted < 0) adjusted = 0;
  return adjusted;
}

export async function getUnpaidLeaveUsageByMonth(
  userId: string,
  rangeStart: Date,
  rangeEnd: Date,
  statuses: Array<"PENDING" | "APPROVED"> = ["PENDING", "APPROVED"]
): Promise<Record<string, number>> {
  const monthStart = new Date(rangeStart.getFullYear(), rangeStart.getMonth(), 1);
  const monthEnd = new Date(rangeEnd.getFullYear(), rangeEnd.getMonth() + 1, 0);

  const unpaidRequests = (await prisma.leaveRequest.findMany({
    where: {
      userId,
      status: { in: statuses },
      leaveType: { in: ["UNPAID_MEDICAL", "UNPAID"] },
      startDate: { lte: monthEnd },
      endDate: { gte: monthStart },
    },
    select: { startDate: true, endDate: true },
  })) ?? [];

  const usage: Record<string, number> = {};

  for (const request of unpaidRequests) {
    const requestStart = request.startDate < monthStart ? monthStart : request.startDate;
    const requestEnd = request.endDate > monthEnd ? monthEnd : request.endDate;
    const requestSegments = splitDateRangeByMonth(requestStart, requestEnd);

    for (const requestSegment of requestSegments) {
      const effectiveStart = request.startDate > requestSegment.startDate ? request.startDate : requestSegment.startDate;
      const effectiveEnd = request.endDate < requestSegment.endDate ? request.endDate : requestSegment.endDate;
      const segmentDays = calculateCalendarDaysForRange(effectiveStart, effectiveEnd);
      const key = buildMonthKey(requestSegment.startDate);
      usage[key] = (usage[key] ?? 0) + segmentDays;
    }
  }

  return usage;
}

export async function ensureUnpaidLeaveWithinMonthlyLimit(
  userId: string,
  startDate: Date,
  endDate: Date,
  monthlyLimit = 30,
  startHalf?: "AM" | "PM" | null,
  endHalf?: "AM" | "PM" | null,
  statuses: Array<"PENDING" | "APPROVED"> = ["PENDING", "APPROVED"]
): Promise<string | null> {
  const existingUsage = await getUnpaidLeaveUsageByMonth(userId, startDate, endDate, statuses);
  const requestSegments = splitDateRangeByMonth(startDate, endDate);

  for (const requestSegment of requestSegments) {
    const segmentDays = calculateCalendarDaysForRange(
      requestSegment.startDate,
      requestSegment.endDate,
      requestSegment.startDate.getTime() === startDate.getTime() ? startHalf : null,
      requestSegment.endDate.getTime() === endDate.getTime() ? endHalf : null
    );
    const key = buildMonthKey(requestSegment.startDate);
    if ((existingUsage[key] ?? 0) + segmentDays > monthlyLimit) {
      return `Unpaid leave cannot exceed ${monthlyLimit} days in a calendar month.`;
    }
  }

  return null;
}

export function parsePolicyTargetRoles(raw: string | null | undefined) {
  if (!raw) return ["ALL"];
  let roles: string[] = [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) roles = parsed.map((item) => String(item).trim()).filter(Boolean);
    else roles = [String(parsed).trim()].filter(Boolean);
  } catch {
    roles = raw.split(",").map((value) => value.trim()).filter(Boolean);
  }
  const normalized = roles.map(normalizePolicyTargetRole).filter(Boolean);
  return normalized.length > 0 ? normalized : ["ALL"];
}
