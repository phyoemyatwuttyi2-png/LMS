import { describe, expect, it } from 'vitest';
import { summarizeOvertimeSchedulesByDayType } from '@/lib/overtime-breakdown';

describe('summarizeOvertimeSchedulesByDayType', () => {
  it('classifies approved overtime by day type based on the request date and hours', async () => {
    const schedules = [
      { startDateTime: new Date('2026-07-08T18:00:00'), totalHours: 3 },
      { startDateTime: new Date('2026-07-11T18:00:00'), totalHours: 2.5 },
      { startDateTime: new Date('2026-07-12T18:00:00'), totalHours: 4 },
      { startDateTime: new Date('2026-07-04T18:00:00'), totalHours: 1.5 },
    ];

    const result = await summarizeOvertimeSchedulesByDayType(schedules as any, async (date) => date.getDate() === 4);

    expect(result).toEqual({
      weekdayHours: 3,
      saturdayHours: 2.5,
      sundayHours: 4,
      holidayHours: 1.5,
      totalHours: 11,
    });
  });
});
