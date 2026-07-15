import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHrAdmin } from "@/lib/session";
import computeOfficeTimeDeduction from "@/lib/officeTime";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await requireHrAdmin();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const url = new URL(request.url);
    const q = String(url.searchParams.get("q") ?? "").trim();
    const startDate = String(url.searchParams.get("startDate") ?? "").trim();
    const endDate = String(url.searchParams.get("endDate") ?? "").trim();
    const page = Math.max(1, Number(url.searchParams.get("page") ?? "1"));
    const pageSize = Math.max(1, Math.min(100, Number(url.searchParams.get("pageSize") ?? "20")));

    const where: any = {};
    if (q) {
      where.OR = [
        { employeeId: { contains: q } },
        { employeeName: { contains: q } },
      ];
    }
    if (startDate) {
      const parsed = new Date(`${startDate}T00:00:00.000Z`);
      if (!Number.isNaN(parsed.getTime())) {
        where.date = { ...(where.date ?? {}), gte: parsed };
      }
    }
    if (endDate) {
      const parsed = new Date(`${endDate}T23:59:59.999Z`);
      if (!Number.isNaN(parsed.getTime())) {
        where.date = { ...(where.date ?? {}), lte: parsed };
      }
    }

    const [total, records] = await Promise.all([
      prisma.fingerprintAttendanceRecord.count({ where }),
      prisma.fingerprintAttendanceRecord.findMany({
        where,
        orderBy: [{ date: "desc" }, { employeeId: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    const allRecordsForTotals = await prisma.fingerprintAttendanceRecord.findMany({
      where,
      select: { employeeId: true, employeeName: true, checkInTime: true, checkOutTime: true, status: true, deductionAmount: true },
    });

    const normalizeEmployeeId = (value: unknown): string | null => {
      const raw = value == null ? "" : String(value).trim();
      if (!raw) return null;
      const numeric = raw.replace(/[^0-9]/g, "");
      return numeric ? String(Number(numeric)) : raw;
    };

    const allEmployeeIds = Array.from(new Set(
      allRecordsForTotals
        .map((record) => String(record.employeeId ?? "").trim())
        .filter(Boolean),
    ));

    const normalizedAttendanceIds = Array.from(new Set(
      allEmployeeIds.map(normalizeEmployeeId).filter(Boolean) as string[],
    ));

    const userLookupIds = Array.from(new Set([...allEmployeeIds, ...normalizedAttendanceIds]));
    const potentialNames = Array.from(new Set(
      allRecordsForTotals
        .map((record) => String(record.employeeName ?? "").trim())
        .filter(Boolean)
        .map((name) => name.toLowerCase()),
    ));

    const userWhere: any = { OR: [] };
    if (userLookupIds.length) {
      userWhere.OR.push({ employeeId: { in: userLookupIds } });
    }
    if (potentialNames.length) {
      userWhere.OR.push(...potentialNames.map((name) => ({ name: { contains: name } })));
    }

    const usersForTotals = userLookupIds.length || potentialNames.length
      ? await prisma.user.findMany({
          where: userWhere,
          select: { id: true, employeeId: true, name: true, basicSalary: true },
        })
      : [];

    const salaryByEmployeeIdForTotals = new Map<string, number>();
    const userIdByEmployeeNumeric = new Map<string, string>();
    const userIdByEmployeeId = new Map<string, string>();
    const userIdByName = new Map<string, string>();

    for (const user of usersForTotals) {
      if (user.employeeId) {
        const rawId = String(user.employeeId).trim();
        const normalized = normalizeEmployeeId(rawId);
        if (normalized) {
          userIdByEmployeeNumeric.set(normalized, user.id);
        }
        userIdByEmployeeId.set(rawId, user.id);
        if (typeof user.basicSalary === 'number') {
          salaryByEmployeeIdForTotals.set(rawId, user.basicSalary);
          if (normalized) salaryByEmployeeIdForTotals.set(normalized, user.basicSalary);
        }
      }
      if (user.name) {
        const normalizedName = String(user.name).trim().toLowerCase();
        userIdByName.set(normalizedName, user.id);
      }
    }

    const totalsByEmployee = new Map<string, { employeeId: string; employeeName: string; totalDeduction: number; recordCount: number }>();
    for (const record of allRecordsForTotals) {
      const key = `${String(record.employeeId ?? "").trim()}|||${String(record.employeeName ?? "").trim()}`;
      const normalizedEmployeeId = normalizeEmployeeId(record.employeeId);
      const salaryKey = String(record.employeeId ?? "").trim();
      let basicSalary = salaryByEmployeeIdForTotals.get(salaryKey);
      if (basicSalary == null && normalizedEmployeeId) {
        basicSalary = salaryByEmployeeIdForTotals.get(normalizedEmployeeId);
      }
      if (basicSalary == null && record.employeeName) {
        const normalizedName = String(record.employeeName).trim().toLowerCase();
        const userId = userIdByName.get(normalizedName);
        if (userId) {
          const matched = usersForTotals.find((user) => user.id === userId);
          if (matched?.basicSalary != null) basicSalary = matched.basicSalary;
        }
      }
      const deduction = computeOfficeTimeDeduction(record.checkInTime, record.checkOutTime, basicSalary && basicSalary > 0 ? basicSalary : undefined, record.status);
      const computedDeductionAmount = Number(deduction.deductionAmount ?? deduction.totalMonetaryDeduction ?? 0);
      const storedDeductionAmount = Number(record.deductionAmount ?? 0);
      const status = String(record.status ?? '').trim().toLowerCase();
      const shouldUseStored = storedDeductionAmount > 0 || ((!record.checkInTime && !record.checkOutTime) && status !== 'partial');
      const totalDeduction = shouldUseStored ? storedDeductionAmount : computedDeductionAmount;
      const existing = totalsByEmployee.get(key);
      if (existing) {
        existing.totalDeduction += totalDeduction;
        existing.recordCount += 1;
      } else {
        totalsByEmployee.set(key, {
          employeeId: String(record.employeeId ?? "").trim(),
          employeeName: String(record.employeeName ?? "").trim(),
          totalDeduction,
          recordCount: 1,
        });
      }
    }

    const deductionTotals = Array.from(totalsByEmployee.values()).sort((a, b) => {
      if (a.employeeId !== b.employeeId) return a.employeeId.localeCompare(b.employeeId);
      return a.employeeName.localeCompare(b.employeeName);
    });
    const grandTotalDeduction = deductionTotals.reduce((sum, item) => sum + item.totalDeduction, 0);

    const employeeIds = Array.from(new Set(records.map((record) => String(record.employeeId ?? "").trim()).filter(Boolean)));
    const normalizedEmployeeIds = Array.from(new Set(employeeIds.map(normalizeEmployeeId).filter(Boolean) as string[]));
    const lookupEmployeeIds = Array.from(new Set([...employeeIds, ...normalizedEmployeeIds]));

    let enrichedRecords = records;
    let salaryByEmployeeIdForRecords = new Map<string, number | null>();
    if (lookupEmployeeIds.length > 0) {
      const users = await prisma.user.findMany({
        where: {
          OR: [
            { employeeId: { in: lookupEmployeeIds } },
            ...lookupEmployeeIds
              .filter((id) => /^[0-9]+$/.test(id))
              .map((id) => ({ employeeId: { contains: id } })),
          ],
        },
        select: { employeeId: true, basicSalary: true, name: true },
      });
      for (const user of users) {
        const rawId = String(user.employeeId ?? "").trim();
        const normalized = normalizeEmployeeId(rawId);
        if (rawId) salaryByEmployeeIdForRecords.set(rawId, user.basicSalary ?? null);
        if (normalized) salaryByEmployeeIdForRecords.set(normalized, user.basicSalary ?? null);
        if (user.name) {
          salaryByEmployeeIdForRecords.set(String(user.name).trim().toLowerCase(), user.basicSalary ?? null);
        }
      }
      enrichedRecords = records.map((record) => {
        const rawRecordId = String(record.employeeId ?? "").trim();
        const normalizedRecordId = normalizeEmployeeId(rawRecordId);
        let basicSalary = Number(salaryByEmployeeIdForRecords.get(rawRecordId) ?? 0);
        if (basicSalary === 0 && normalizedRecordId) {
          basicSalary = Number(salaryByEmployeeIdForRecords.get(normalizedRecordId) ?? 0);
        }
        if (basicSalary === 0 && record.employeeName) {
          basicSalary = Number(salaryByEmployeeIdForRecords.get(String(record.employeeName).trim().toLowerCase()) ?? 0);
        }
        const deduction = computeOfficeTimeDeduction(record.checkInTime, record.checkOutTime, basicSalary > 0 ? basicSalary : undefined, record.status);
        const computedDeductionAmount = Number(deduction.deductionAmount ?? deduction.totalMonetaryDeduction ?? 0);
        const storedDeductionAmount = Number(record.deductionAmount ?? 0);
        const status = String(record.status ?? '').trim().toLowerCase();
        const useStored = storedDeductionAmount > 0 || ((!record.checkInTime && !record.checkOutTime) && status !== 'partial');
        const value = useStored ? storedDeductionAmount : computedDeductionAmount;
        return {
          ...record,
          deductionAmount: value,
          basicSalary: basicSalary > 0 ? basicSalary : undefined,
          isHalfDay: deduction.isHalfDay,
        };
      });
    }

    return NextResponse.json({ ok: true, data: enrichedRecords, total, deductionTotals, grandTotalDeduction });
  } catch (err: any) {
    console.error("[hr-admin/attendance/fingerprint/records]", err);
    return NextResponse.json({ error: err?.message || "Failed to load fingerprint records" }, { status: 500 });
  }
}
