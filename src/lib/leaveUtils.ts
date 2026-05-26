// src/lib/leaveUtils.ts

import { PrismaClient } from "@prisma/client";

/**
 * Calculate the number of business days between two dates.
 * Weekends (Sat/Sun) and company holidays are excluded.
 * If `isHalfDay` is true and the range is a single day, the function returns 0.5.
 */
export async function calculateBusinessDays(
  startDate: Date,
  endDate: Date,
  isHalfDay: boolean
): Promise<number> {
  // Ensure proper order
  if (endDate < startDate) {
    throw new Error("endDate must be on or after startDate");
  }

  // Half‑day shortcut – only valid when start and end are the same day
  if (isHalfDay && startDate.toDateString() === endDate.toDateString()) {
    const dayOfWeek = startDate.getDay(); // 0 = Sun, 6 = Sat
    if (dayOfWeek === 0 || dayOfWeek === 6) return 0;
    const prisma = getPrismaClient();
    const holiday = await prisma.companyHoliday.findUnique({ where: { date: startDate } });
    return holiday ? 0 : 0.5;
  }

  const prisma = getPrismaClient();
  let businessDays = 0;
  const current = new Date(startDate);
  while (current <= endDate) {
    const dayOfWeek = current.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    if (!isWeekend) {
      const holiday = await prisma.companyHoliday.findUnique({ where: { date: new Date(current) } });
      if (!holiday) businessDays++;
    }
    current.setDate(current.getDate() + 1);
  }
  return businessDays;
}

/** Singleton Prisma client to avoid multiple instances in dev */
let prismaSingleton: PrismaClient | null = null;
function getPrismaClient(): PrismaClient {
  if (prismaSingleton) return prismaSingleton;
  if (process.env.NODE_ENV === "production") {
    prismaSingleton = new PrismaClient();
  } else {
    const globalAny: any = global;
    if (!globalAny.__prisma) {
      globalAny.__prisma = new PrismaClient();
    }
    prismaSingleton = globalAny.__prisma;
  }
  return prismaSingleton;
}


/**
 * Calculate the number of business days between two dates.
 * Weekends (Sat/Sun) and company holidays are excluded.
 * If `isHalfDay` is true and the range is a single day, the function returns 0.5.
 */
export async function calculateBusinessDays(
  startDate: Date,
  endDate: Date,
  isHalfDay: boolean
): Promise<number> {
  // Ensure proper order
  if (endDate < startDate) {
    throw new Error("endDate must be on or after startDate");
  }

  // Half‑day shortcut – only valid when start and end are the same day
  if (isHalfDay && startDate.toDateString() === endDate.toDateString()) {
    const dayOfWeek = startDate.getDay(); // 0 = Sun, 6 = Sat
    if (dayOfWeek === 0 || dayOfWeek === 6) return 0;
    const prisma = getPrismaClient();
    const holiday = await prisma.companyHoliday.findUnique({ where: { date: startDate } });
    return holiday ? 0 : 0.5;
  }

  const prisma = getPrismaClient();
  let businessDays = 0;
  const current = new Date(startDate);
  while (current <= endDate) {
    const dayOfWeek = current.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    if (!isWeekend) {
      const holiday = await prisma.companyHoliday.findUnique({ where: { date: new Date(current) } });
      if (!holiday) businessDays++;
    }
    current.setDate(current.getDate() + 1);
  }
  return businessDays;
}

/** Singleton Prisma client to avoid multiple instances in dev */
let prismaSingleton: PrismaClient | null = null;
function getPrismaClient(): PrismaClient {
  if (prismaSingleton) return prismaSingleton;
  if (process.env.NODE_ENV === "production") {
    prismaSingleton = new PrismaClient();
  } else {
    const globalAny: any = global;
    if (!globalAny.__prisma) {
      globalAny.__prisma = new PrismaClient();
    }
    prismaSingleton = globalAny.__prisma;
  }
  return prismaSingleton;
}
