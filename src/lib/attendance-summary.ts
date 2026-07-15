import fs from "fs/promises";
import path from "path";

export type AttendanceRow = {
  employeeId: string;
  name: string;
  date: string; // YYYY-MM-DD
  clockIn?: string;
  clockOut?: string;
  lateMinutes: number;
  absent: boolean;
  otHours: number;
  workHours: number;
  holiday: boolean;
  weekend: boolean;
  department?: string;
};

export type MonthlyAttendanceEmployeeSummary = {
  employeeId: string;
  name: string;
  department: string;
  month: string;
  daysRecorded: number;
  presentDays: number;
  absentDays: number;
  lateCount: number;
  totalLateMinutes: number;
  totalOtHours: number;
  totalWorkHours: number;
  holidayDays: number;
  weekendDays: number;
};

export type MonthlyAttendanceSummary = {
  month: string;
  generatedAt: string;
  sourceRows: number;
  employeeSummaries: MonthlyAttendanceEmployeeSummary[];
  totals: {
    employees: number;
    records: number;
    totalWorkHours: number;
    totalOtHours: number;
    totalAbsentDays: number;
    totalLateMinutes: number;
  };
};

const ATTENDANCE_DIR = path.join(process.cwd(), "data", "attendance");
const HISTORY_DIR = path.join(ATTENDANCE_DIR, "history");
const MONTHLY_DIR = path.join(ATTENDANCE_DIR, "monthly");
const SHEET_PATH = path.join(ATTENDANCE_DIR, "sheet.json");

function parseNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value == null) return 0;
  const normalized = String(value).replace(/,/g, "").trim();
  if (normalized === "") return 0;
  if (/^\d+:\d{1,2}$/.test(normalized)) {
    const [hours, mins] = normalized.split(":").map((v) => Number(v));
    if (Number.isFinite(hours) && Number.isFinite(mins)) return hours + mins / 60;
  }
  const digits = normalized.replace(/[^0-9.+-]/g, "");
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : 0;
}

function parseDate(value: unknown): string | null {
  if (!value) return null;
  const text = String(value).trim();
  if (!text) return null;
  const asDate = new Date(text);
  if (!Number.isNaN(asDate.getTime())) return asDate.toISOString().slice(0, 10);
  const parts = text.split(/[\/\-\.]/).map((p) => p.trim());
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      const iso = `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
      const d = new Date(iso);
      if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    }
    if (parts[2].length === 4) {
      const iso = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
      const d = new Date(iso);
      if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
    }
  }
  return null;
}

function parseBool(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  const text = String(value ?? "").trim().toLowerCase();
  return ["true", "yes", "y", "1", "present", "p"].includes(text);
}

function normalizeKey(key: string): string {
  return key.trim().toLowerCase();
}

function findField(row: Record<string, unknown>, candidates: string[]): unknown {
  const normalized = Object.keys(row).reduce<Record<string, unknown>>((acc, rawKey) => {
    acc[normalizeKey(rawKey)] = row[rawKey];
    return acc;
  }, {});
  for (const candidate of candidates) {
    const value = normalized[normalizeKey(candidate)];
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return value;
    }
  }
  return undefined;
}

function normalizeAttendanceRow(row: Record<string, unknown>): AttendanceRow | null {
  const employeeId = String(
    findField(row, ["Emp No.", "AC-No.", "Employee ID", "employeeid", "empid", "id"]) ?? ""
  ).trim();
  const name = String(findField(row, ["Name", "Employee", "Full Name"]) ?? "").trim();
  const dateValue = findField(row, ["Date", "date", "Attendance Date", "date/time", "datetime"]);
  const date = parseDate(dateValue);
  if (!date) return null;

  const absentValue = findField(row, ["Absent", "Absence"]);
  const lateValue = findField(row, ["Late", "Late Minutes", "Late (min)"]);
  const otValue = findField(row, ["OT Time", "OT", "Overtime", "Overtime Hours"]);
  const workValue = findField(row, ["Work Time", "Work Hours", "Hours", "Total Hours"]);
  const holidayValue = findField(row, ["Holiday", "Is Holiday", "Public Holiday"]);
  const weekendValue = findField(row, ["WeekEnd", "Weekend", "weekend"]);
  const department = String(findField(row, ["Department", "Dept", "Division"]) ?? "").trim();

  const lateMinutes = parseNumber(lateValue);
  const absent = parseBool(absentValue);
  const otHours = parseNumber(otValue);
  const workHours = parseNumber(workValue);

  return {
    employeeId,
    name,
    date,
    clockIn: String(findField(row, ["Clock In", "In", "Check In"]) ?? "").trim(),
    clockOut: String(findField(row, ["Clock Out", "Out", "Check Out"]) ?? "").trim(),
    lateMinutes,
    absent,
    otHours,
    workHours,
    holiday: parseBool(holidayValue),
    weekend: parseBool(weekendValue),
    department,
  };
}

function monthFromDate(date: string): string | null {
  if (!date || date.length < 7) return null;
  return date.slice(0, 7);
}

async function ensureDirs() {
  await fs.mkdir(HISTORY_DIR, { recursive: true });
  await fs.mkdir(MONTHLY_DIR, { recursive: true });
}

async function readJsonFile(filePath: string): Promise<any> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw || "null");
  } catch {
    return null;
  }
}

async function getSheetRows(): Promise<Record<string, unknown>[]> {
  const sheet = await readJsonFile(SHEET_PATH);
  if (!Array.isArray(sheet)) return [];
  return sheet;
}

async function getHistoryRows(): Promise<Record<string, unknown>[]> {
  try {
    const files = await fs.readdir(HISTORY_DIR);
    const rows: Record<string, unknown>[] = [];
    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      const raw = await readJsonFile(path.join(HISTORY_DIR, file));
      if (Array.isArray(raw)) {
        rows.push(...raw);
      } else if (raw && Array.isArray(raw.sheet)) {
        rows.push(...raw.sheet);
      }
    }
    return rows;
  } catch {
    return [];
  }
}

export async function buildMonthlyAttendanceSummaries(): Promise<MonthlyAttendanceSummary[]> {
  await ensureDirs();

  const sheetRows = await getSheetRows();
  const historyRows = await getHistoryRows();
  const allRows = [...sheetRows, ...historyRows];
  const normalized = allRows
    .map((row) => normalizeAttendanceRow(row))
    .filter((row): row is AttendanceRow => row !== null && !!row.date && (!!row.employeeId || !!row.name));

  const summaryMap = new Map<string, Map<string, { data: MonthlyAttendanceEmployeeSummary; dates: Set<string>; absentDates: Set<string>; presentDates: Set<string>; }>>();

  for (const row of normalized) {
    const month = monthFromDate(row.date);
    if (!month) continue;
    const key = row.employeeId || row.name;
    if (!summaryMap.has(month)) summaryMap.set(month, new Map());
    const monthMap = summaryMap.get(month)!;
    if (!monthMap.has(key)) {
      monthMap.set(key, {
        data: {
          employeeId: row.employeeId,
          name: row.name,
          department: row.department || "",
          month,
          daysRecorded: 0,
          presentDays: 0,
          absentDays: 0,
          lateCount: 0,
          totalLateMinutes: 0,
          totalOtHours: 0,
          totalWorkHours: 0,
          holidayDays: 0,
          weekendDays: 0,
        },
        dates: new Set(),
        absentDates: new Set(),
        presentDates: new Set(),
      });
    }

    const entry = monthMap.get(key)!;
    entry.dates.add(row.date);
    if (row.absent) {
      entry.absentDates.add(row.date);
    } else {
      entry.presentDates.add(row.date);
    }
    if (row.lateMinutes > 0) {
      entry.data.lateCount += 1;
      entry.data.totalLateMinutes += row.lateMinutes;
    }
    entry.data.totalOtHours += row.otHours;
    entry.data.totalWorkHours += row.workHours;
    if (row.holiday) entry.data.holidayDays += 1;
    if (row.weekend) entry.data.weekendDays += 1;
    if (row.department) entry.data.department = row.department;
  }

  const summaries: MonthlyAttendanceSummary[] = [];
  for (const [month, monthMap] of summaryMap.entries()) {
    const employeeSummaries: MonthlyAttendanceEmployeeSummary[] = [];
    let totalWorkHours = 0;
    let totalOtHours = 0;
    let totalAbsentDays = 0;
    let totalLateMinutes = 0;

    for (const employeeEntry of monthMap.values()) {
      const data = employeeEntry.data;
      data.daysRecorded = employeeEntry.dates.size;
      data.presentDays = employeeEntry.presentDates.size;
      data.absentDays = employeeEntry.absentDates.size;
      totalWorkHours += data.totalWorkHours;
      totalOtHours += data.totalOtHours;
      totalAbsentDays += data.absentDays;
      totalLateMinutes += data.totalLateMinutes;
      employeeSummaries.push(data);
    }

    const summary: MonthlyAttendanceSummary = {
      month,
      generatedAt: new Date().toISOString(),
      sourceRows: normalized.length,
      employeeSummaries: employeeSummaries.sort((a, b) => a.name.localeCompare(b.name)),
      totals: {
        employees: employeeSummaries.length,
        records: normalized.length,
        totalWorkHours: Number(totalWorkHours.toFixed(2)),
        totalOtHours: Number(totalOtHours.toFixed(2)),
        totalAbsentDays,
        totalLateMinutes: totalLateMinutes,
      },
    };

    summaries.push(summary);
    const targetPath = path.join(MONTHLY_DIR, `${month}.json`);
    await fs.writeFile(targetPath, JSON.stringify(summary, null, 2), "utf8");
  }

  return summaries;
}

export async function getMonthlyAttendanceSummary(month: string): Promise<MonthlyAttendanceSummary | null> {
  await ensureDirs();
  const filePath = path.join(MONTHLY_DIR, `${month}.json`);
  const summary = await readJsonFile(filePath);
  if (summary && typeof summary === "object" && summary.month === month) {
    return summary as MonthlyAttendanceSummary;
  }
  const summaries = await buildMonthlyAttendanceSummaries();
  return summaries.find((summary) => summary.month === month) ?? null;
}
