export type OvertimeDayTypeSummary = {
  weekdayHours: number;
  saturdayHours: number;
  sundayHours: number;
  holidayHours: number;
  totalHours: number;
  weekdayDays?: number;
  saturdayDays?: number;
  sundayDays?: number;
  holidayDays?: number;
};

function startOfNextDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
}

export async function summarizeOvertimeSchedulesByDayType(
  schedules: Array<{ startDateTime: Date | string; endDateTime?: Date | string; totalHours?: number | null }>,
  isHoliday: (date: Date) => Promise<boolean> | boolean,
): Promise<OvertimeDayTypeSummary> {
  const summary: OvertimeDayTypeSummary = {
    weekdayHours: 0,
    saturdayHours: 0,
    sundayHours: 0,
    holidayHours: 0,
    totalHours: 0,
  };

  for (const schedule of schedules) {
    const start = new Date(schedule.startDateTime as any);
    const end = schedule.endDateTime ? new Date(schedule.endDateTime as any) : new Date(start.getTime() + ((Number(schedule.totalHours ?? 0) || 0) * 3600000));
    const totalHours = Number(schedule.totalHours ?? 0);
    if (!Number.isFinite(totalHours) || totalHours <= 0) continue;
    if (!(end > start)) continue;

    const durationMs = end.getTime() - start.getTime();
    const durationHours = durationMs / 3600000;
    if (!(durationHours > 0)) continue;

    // Walk the schedule across day boundaries and attribute hours to each day type
    let cursor = new Date(start);
    while (cursor < end) {
      const dayEnd = startOfNextDay(cursor);
      const segmentEnd = dayEnd < end ? dayEnd : end;
      const segMs = segmentEnd.getTime() - cursor.getTime();
      const segHours = segMs / 3600000;
      const allocated = (segHours / durationHours) * totalHours;

      const isHol = await isHoliday(new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()));
      const dow = cursor.getDay();
      if (isHol) summary.holidayHours += allocated;
      else if (dow === 0) summary.sundayHours += allocated;
      else if (dow === 6) summary.saturdayHours += allocated;
      else summary.weekdayHours += allocated;

      // count this calendar date toward the corresponding day-type
      if (isHol) summary.holidayDays = (summary.holidayDays ?? 0) + 1;
      else if (dow === 0) summary.sundayDays = (summary.sundayDays ?? 0) + 1;
      else if (dow === 6) summary.saturdayDays = (summary.saturdayDays ?? 0) + 1;
      else summary.weekdayDays = (summary.weekdayDays ?? 0) + 1;

      summary.totalHours += allocated;
      cursor = new Date(segmentEnd);
    }
  }

  // Round to 3 decimals to avoid floating point drift
  summary.weekdayHours = Math.round(summary.weekdayHours * 1000) / 1000;
  summary.saturdayHours = Math.round(summary.saturdayHours * 1000) / 1000;
  summary.sundayHours = Math.round(summary.sundayHours * 1000) / 1000;
  summary.holidayHours = Math.round(summary.holidayHours * 1000) / 1000;
  summary.totalHours = Math.round(summary.totalHours * 1000) / 1000;

  return summary;
}

type ApprovedOvertimeAllocation = {
  approvedWeekdayOvertimeHours: number;
  approvedSaturdayOvertimeHours: number;
  approvedSundayOvertimeHours: number;
  approvedHolidayOvertimeHours: number;
};

function roundOvertimeHours(value: number) {
  return Math.round(value * 1000) / 1000;
}

export async function computeApprovedOvertimeBySchedule(
  schedule: { startDateTime: Date | string; endDateTime?: Date | string; totalHours?: number | null },
  isHoliday: (date: Date) => Promise<boolean> | boolean,
): Promise<{ breakdown: OvertimeDayTypeSummary } & ApprovedOvertimeAllocation> {
  const breakdown = await summarizeOvertimeSchedulesByDayType([schedule], isHoliday);
  const totalHours = Number(schedule.totalHours ?? 0);
  const overtimeHours = Math.max(0, totalHours - 8);

  if (overtimeHours <= 0 || breakdown.totalHours <= 0) {
    return {
      breakdown,
      approvedWeekdayOvertimeHours: 0,
      approvedSaturdayOvertimeHours: 0,
      approvedSundayOvertimeHours: 0,
      approvedHolidayOvertimeHours: 0,
    };
  }

  const ratio = overtimeHours / breakdown.totalHours;
  return {
    breakdown,
    approvedWeekdayOvertimeHours: roundOvertimeHours(breakdown.weekdayHours * ratio),
    approvedSaturdayOvertimeHours: roundOvertimeHours(breakdown.saturdayHours * ratio),
    approvedSundayOvertimeHours: roundOvertimeHours(breakdown.sundayHours * ratio),
    approvedHolidayOvertimeHours: roundOvertimeHours(breakdown.holidayHours * ratio),
  };
}
