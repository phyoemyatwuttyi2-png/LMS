export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { isHrUser } from "@/lib/session";
import { summarizeOvertimeSchedulesByDayType, computeApprovedOvertimeBySchedule } from "@/lib/overtime-breakdown";
import { isHoliday } from "@/lib/leaveUtils";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions as any) as any;
  if (!session?.user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (!isHrUser(session)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const url = new URL(req.url);
  const start = url.searchParams.get("start");
  const end = url.searchParams.get("end");

  if (!start || !end) return NextResponse.json({ error: "start and end query parameters are required" }, { status: 400 });

  const startDate = new Date(start);
  const endDate = new Date(end);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return NextResponse.json({ error: "Invalid date range" }, { status: 400 });
  }

  // Find overtime schedules approved by HR that start within the requested window
  const schedules = await prisma.overtimeSchedule.findMany({
    where: {
      status: "APPROVED",
      startDateTime: { gte: startDate, lte: endDate },
    },
    include: { user: true },
    orderBy: { startDateTime: "desc" },
  });

  const payload: any[] = [];
  for (const s of schedules) {
    const persistedWeekday = Number((s as any).approvedWeekdayOvertimeHours ?? 0);
    const persistedSaturday = Number((s as any).approvedSaturdayOvertimeHours ?? 0);
    const persistedSunday = Number((s as any).approvedSundayOvertimeHours ?? 0);
    const persistedHoliday = Number((s as any).approvedHolidayOvertimeHours ?? 0);

    let approvedWeekdayOvertimeHours = persistedWeekday;
    let approvedSaturdayOvertimeHours = persistedSaturday;
    let approvedSundayOvertimeHours = persistedSunday;
    let approvedHolidayOvertimeHours = persistedHoliday;
    let breakdown: any = undefined;

    if (!approvedWeekdayOvertimeHours && !approvedSaturdayOvertimeHours && !approvedSundayOvertimeHours && !approvedHolidayOvertimeHours) {
      const derived = await computeApprovedOvertimeBySchedule(
        { startDateTime: s.startDateTime, endDateTime: s.endDateTime, totalHours: s.totalHours },
        async (date) => isHoliday(date),
      );
      breakdown = derived.breakdown;
      approvedWeekdayOvertimeHours = derived.approvedWeekdayOvertimeHours;
      approvedSaturdayOvertimeHours = derived.approvedSaturdayOvertimeHours;
      approvedSundayOvertimeHours = derived.approvedSundayOvertimeHours;
      approvedHolidayOvertimeHours = derived.approvedHolidayOvertimeHours;
    }

    let dayType = 1;
    if (approvedWeekdayOvertimeHours > 0) dayType = 1;
    else if (approvedSaturdayOvertimeHours > 0) dayType = 2;
    else if (approvedSundayOvertimeHours > 0) dayType = 3;
    else if (approvedHolidayOvertimeHours > 0) dayType = 4;
    else {
      const d = new Date(s.startDateTime);
      const hol = await isHoliday(new Date(d.getFullYear(), d.getMonth(), d.getDate()));
      if (hol) dayType = 4;
      else if (d.getDay() === 6) dayType = 2;
      else if (d.getDay() === 0) dayType = 3;
      else dayType = 1;
    }

    payload.push({
      id: s.id,
      user: { id: s.user.id, name: s.user.name, email: s.user.email },
      startDateTime: s.startDateTime.toISOString(),
      endDateTime: s.endDateTime.toISOString(),
      totalHours: s.totalHours,
      projectTitle: s.projectTitle ?? null,
      approvedWeekdayOvertimeHours,
      approvedSaturdayOvertimeHours,
      approvedSundayOvertimeHours,
      approvedHolidayOvertimeHours,
      approvedWeekdayOtHours: approvedWeekdayOvertimeHours,
      approvedSaturdayOtHours: approvedSaturdayOvertimeHours,
      approvedSundayOtHours: approvedSundayOvertimeHours,
      approvedHolidayOtHours: approvedHolidayOvertimeHours,
      dayType,
    });
  }

  return NextResponse.json({ schedules: payload });
}
