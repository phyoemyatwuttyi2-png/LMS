import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHrAdmin } from "@/lib/session";
import * as XLSX from "xlsx";
import computeOfficeTimeDeduction from '@/lib/officeTime';
import { getDailyRate } from '@/LeaveCalculator';

const KNOWN_KEYS = {
  employeeId: ["emp no.", "ac-no.", "employee id", "employeeid", "empid", "id", "emp no", "card no"],
  employeeName: ["name", "employee", "full name", "employee name"],
  date: ["date", "attendance date", "datetime", "date/time", "tran date", "timestamp", "time"],
  checkInTime: ["check in", "check-in", "in", "clock in", "time in", "login time"],
  checkOutTime: ["check out", "check-out", "out", "clock out", "time out", "logout time"],
};

function normalizeKey(key: string) {
  return String(key ?? "").trim().toLowerCase();
}

function findField(row: Record<string, unknown>, candidates: string[]) {
  const normalized: Record<string, unknown> = {};
  for (const rawKey of Object.keys(row || {})) {
    normalized[normalizeKey(rawKey)] = row[rawKey];
  }
  for (const candidate of candidates) {
    const value = normalized[normalizeKey(candidate)];
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return value;
    }
  }
  return undefined;
}

function parseDate(value: unknown): string | null {
  if (!value) return null;

  if (value instanceof Date) {
    if (!Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
    return null;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    // Excel serial dates often arrive as numeric values.
    const serial = Math.floor(value);
    if (serial > 0) {
      const excelEpoch = Date.UTC(1899, 11, 31);
      const date = new Date(excelEpoch + (serial - 1) * 24 * 60 * 60 * 1000);
      if (!Number.isNaN(date.getTime())) return date.toISOString().slice(0, 10);
    }
  }

  const text = String(value).trim();
  if (!text) return null;

  const direct = new Date(text);
  if (!Number.isNaN(direct.getTime())) {
    return direct.toISOString().slice(0, 10);
  }

  const parts = text.split(/[\/\-.\s]+/).filter(Boolean);
  if (parts.length >= 3) {
    const maybeIso = `${parts[0].padStart(4, "0")}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
    const isoDate = new Date(maybeIso);
    if (!Number.isNaN(isoDate.getTime())) return isoDate.toISOString().slice(0, 10);
    const maybeDmy = `${parts[2].padStart(4, "0")}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
    const dmyDate = new Date(maybeDmy);
    if (!Number.isNaN(dmyDate.getTime())) return dmyDate.toISOString().slice(0, 10);
  }

  return null;
}

function parseTime(value: unknown): string | null {
  if (value === null || value === undefined) return null;

  if (value instanceof Date) {
    const hours = value.getHours();
    const minutes = value.getMinutes();
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    if (value >= 0 && value < 1) {
      // Excel time values can be fractions of a day.
      const totalMinutes = Math.round(value * 24 * 60);
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      if (hours >= 0 && hours < 24 && minutes >= 0 && minutes < 60) {
        return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
      }
    }
    const hours = Math.floor(value / 100);
    const minutes = Math.floor(value % 100);
    if (!Number.isNaN(hours) && !Number.isNaN(minutes) && hours >= 0 && hours < 24 && minutes >= 0 && minutes < 60) {
      return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
    }
  }

  const text = String(value).trim();
  if (!text) return null;
  const parts = text.split(/[:\.\s]+/).filter(Boolean);
  if (parts.length >= 2) {
    const hours = Number(parts[0]);
    const minutes = Number(parts[1]);
    if (!Number.isNaN(hours) && !Number.isNaN(minutes) && hours >= 0 && hours < 24 && minutes >= 0 && minutes < 60) {
      return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
    }
  }
  const numeric = Number(text.replace(/[^0-9]/g, ""));
  if (!Number.isNaN(numeric)) {
    const hours = Math.floor(numeric / 100);
    const minutes = numeric % 100;
    if (hours >= 0 && hours < 24 && minutes >= 0 && minutes < 60) {
      return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
    }
  }
  return null;
}

function normalizeEmployeeId(value: unknown): string | null {
  const raw = value == null ? "" : String(value).trim();
  if (!raw) return null;
  const numeric = raw.replace(/[^0-9]/g, "");
  return numeric ? String(Number(numeric)) : raw;
}

async function findUserByEmployeeId(employeeId: string, employeeName?: string) {
  const normalizedId = normalizeEmployeeId(employeeId);
  const orConditions: Array<Record<string, unknown>> = [
    { employeeId },
  ];
  if (normalizedId && normalizedId !== employeeId) {
    orConditions.push({ employeeId: normalizedId });
  }
  if (normalizedId && /^[0-9]+$/.test(normalizedId)) {
    orConditions.push({ employeeId: { contains: normalizedId } });
  }

  let user = await prisma.user.findFirst({
    where: { OR: orConditions },
    select: { basicSalary: true, employeeId: true, name: true },
  });

  if (!user && employeeName) {
    const normalizedName = String(employeeName).trim();
    if (normalizedName) {
      user = await prisma.user.findFirst({
        where: { name: { contains: normalizedName } },
        select: { basicSalary: true, employeeId: true, name: true },
      });
    }
  }

  return user;
}

function getStatus(checkInTime: string | null, checkOutTime: string | null) {
  if (checkInTime && checkOutTime) return "Present";
  if (checkInTime || checkOutTime) return "Partial";
  return "Absent";
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: Request) {
  let session;
  try {
    session = await requireHrAdmin();
  } catch (err) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  try {
    const form = await request.formData();
    const file = form.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const force = new URL(request.url).searchParams.get("force") === "true";
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      return NextResponse.json({ error: "Uploaded workbook contains no sheets" }, { status: 400 });
    }
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet) {
      return NextResponse.json({ error: "Uploaded workbook contains no worksheet data" }, { status: 400 });
    }
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: null,
      raw: true,
      blankrows: false,
    });
    const filename = file.name;

    if (!rows || rows.length === 0) {
      return NextResponse.json({ error: "Uploaded workbook contains no data rows" }, { status: 400 });
    }

    const importRecord = await prisma.fingerprintAttendanceImport.create({
      data: {
        filename,
        uploaderId: session.user.id,
      },
    });

    let rowCount = 0;
    let successCount = 0;
    let duplicateCount = 0;
    let errorCount = 0;
    const rowErrors: string[] = [];

    for (const row of rows) {
      rowCount += 1;
      try {
        const employeeId = String(findField(row, KNOWN_KEYS.employeeId) ?? "").trim();
        const employeeName = String(findField(row, KNOWN_KEYS.employeeName) ?? "").trim();
        const dateValue = findField(row, KNOWN_KEYS.date);
        const checkInTime = parseTime(findField(row, KNOWN_KEYS.checkInTime));
        const checkOutTime = parseTime(findField(row, KNOWN_KEYS.checkOutTime));

        const date = parseDate(dateValue);
        if (!employeeId || !date) {
          errorCount += 1;
          rowErrors.push(`Row ${rowCount}: invalid employee ID or date`);
          continue;
        }

        const status = getStatus(checkInTime, checkOutTime);
        const user = await findUserByEmployeeId(employeeId, employeeName);
        const basicSalary = user && typeof user.basicSalary === "number" ? user.basicSalary : undefined;
        const deduction = computeOfficeTimeDeduction(checkInTime, checkOutTime, basicSalary, status);
        const deductionAmount = deduction.deductionAmount ?? deduction.totalMonetaryDeduction;
        const shouldApplyHalfDay = deduction.isHalfDay
          || status === "Partial"
          || checkInTime === "00:00"
          || checkOutTime === "00:00";

        const recordData = {
          importId: importRecord.id,
          employeeId,
          employeeName: employeeName || "",
          date: new Date(`${date}T00:00:00.000Z`),
          checkInTime,
          checkOutTime,
          status,
          arrivalMinutesLate: deduction.arrivalMinutesLate,
          departureMinutesEarly: deduction.departureMinutesEarly,
          deductionAmount,
          isHalfDay: Boolean(shouldApplyHalfDay || deduction.isHalfDay),
        };

        if (force) {
          await prisma.fingerprintAttendanceRecord.upsert({
            where: { employeeId_date: { employeeId, date: recordData.date } },
            create: recordData,
            update: {
              employeeName: recordData.employeeName,
              checkInTime: recordData.checkInTime,
              checkOutTime: recordData.checkOutTime,
              status: recordData.status,
              arrivalMinutesLate: recordData.arrivalMinutesLate,
              departureMinutesEarly: recordData.departureMinutesEarly,
              deductionAmount: recordData.deductionAmount,
              isHalfDay: recordData.isHalfDay,
              updatedAt: new Date(),
            },
          });
          successCount += 1;
        } else {
          const existing = await prisma.fingerprintAttendanceRecord.findUnique({
            where: { employeeId_date: { employeeId, date: recordData.date } },
          });
          if (existing) {
            duplicateCount += 1;
            continue;
          }
          await prisma.fingerprintAttendanceRecord.create({ data: recordData });
          successCount += 1;
        }
      } catch (err) {
        errorCount += 1;
      }
    }

    await prisma.fingerprintAttendanceImport.update({
      where: { id: importRecord.id },
      data: {
        rowCount,
        successCount,
        duplicateCount,
        errorCount,
      },
    });

    return NextResponse.json({
      ok: true,
      rowCount,
      successCount,
      duplicateCount,
      errorCount,
      errors: rowErrors,
    });
  } catch (err: any) {
    console.error("Fingerprint attendance import failed:", err);
    return NextResponse.json({ error: err?.message || "Import failed" }, { status: 500 });
  }
}
