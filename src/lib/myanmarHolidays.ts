export type MyanmarHoliday = {
  name: string;
  date: string;
  description?: string;
};

const NATIONAL_HOLIDAYS = [
  { name: "New Year's Day", month: 1, day: 1 },
  { name: "Independence Day", month: 1, day: 4 },
  { name: "Union Day", month: 2, day: 12 },
  { name: "Peasants' Day", month: 3, day: 2 },
  { name: "Resistance Day", month: 3, day: 27 },
  { name: "Labour Day", month: 5, day: 1 },
  { name: "Martyrs' Day", month: 7, day: 19 },
  { name: "National Day", month: 12, day: 10 },
];

function formatDate(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function getMyanmarPublicHolidays(year: number): MyanmarHoliday[] {
  return NATIONAL_HOLIDAYS.map((holiday) => ({
    name: holiday.name,
    date: formatDate(year, holiday.month, holiday.day),
    description: `Myanmar public holiday: ${holiday.name}`,
  }));
}

export function getMyanmarPublicHolidayYears(startYear: number, count: number): MyanmarHoliday[] {
  const holidays: MyanmarHoliday[] = [];
  for (let year = startYear; year < startYear + count; year += 1) {
    holidays.push(...getMyanmarPublicHolidays(year));
  }
  return holidays;
}
