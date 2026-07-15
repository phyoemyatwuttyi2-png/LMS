import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getMyanmarPublicHolidays } from "@/lib/myanmarHolidays";
import { toDateOnlyString } from "@/lib/utils";

export async function GET() {
  const holidays = await prisma.companyHoliday.findMany({ orderBy: { date: "asc" } });

  // Generate Gregorian holidays for years 2024 to 2028
  const currentYear = new Date().getFullYear();
  const yearsToGenerate = [currentYear - 1, currentYear, currentYear + 1, currentYear + 2];
  const gregHolidays: { date: string; name: string }[] = [];
  for (const y of yearsToGenerate) {
    const list = getMyanmarPublicHolidays(y);
    for (const h of list) {
      gregHolidays.push({
        date: h.date,
        name: h.name,
      });
    }
  }

  // Merge and deduplicate by date
  const allHolidaysMap = new Map<string, string>();
  for (const h of gregHolidays) {
    allHolidaysMap.set(h.date, h.name);
  }
  for (const h of holidays) {
    const dateStr = toDateOnlyString(h.date);
    if (dateStr) allHolidaysMap.set(dateStr, h.name);
  }

  const merged = Array.from(allHolidaysMap.entries()).map(([date, name]) => ({
    date,
    name,
  })).sort((a, b) => a.date.localeCompare(b.date));

  return NextResponse.json(merged);
}
