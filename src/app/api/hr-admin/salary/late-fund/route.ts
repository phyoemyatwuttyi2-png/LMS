import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import computeOfficeTimeDeduction from '@/lib/officeTime';

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const employeeIds: string[] = Array.isArray(body.employeeIds) ? body.employeeIds.filter(Boolean) : [];
    const employeeNames: string[] = Array.isArray(body.employeeNames) ? body.employeeNames.filter(Boolean) : [];
    const userIds: string[] = Array.isArray(body.userIds) ? body.userIds.filter(Boolean) : [];
    const startDate = body.startDate;
    const endDate = body.endDate;

    if (!startDate || !endDate) return NextResponse.json({ ok: false, error: "Missing startDate or endDate" }, { status: 400 });
    if (!employeeIds.length && !employeeNames.length && !userIds.length) return NextResponse.json({ ok: true, data: {} });

    const gte = new Date(`${startDate}T00:00:00.000Z`);
    const lte = new Date(`${endDate}T23:59:59.999Z`);
    let map: Record<string, number> = {};
    let arrivalMap: Record<string, number> = {};
    let departureMap: Record<string, number> = {};

    const normalizeEmployeeId = (value: unknown): string | null => {
      const raw = value == null ? "" : String(value).trim();
      if (!raw) return null;
      const numeric = raw.replace(/[^0-9]/g, "");
      return numeric ? String(Number(numeric)) : raw;
    };

    const attendanceWhereOr: any[] = [];
    const rawEmployeeIds = employeeIds.map((id) => String(id).trim()).filter(Boolean);
    const normalizedEmployeeIds = Array.from(
      new Set(rawEmployeeIds.map(normalizeEmployeeId).filter(Boolean) as string[]),
    );
    const exactEmployeeIds = Array.from(new Set([...rawEmployeeIds, ...normalizedEmployeeIds]));
    if (exactEmployeeIds.length) {
      attendanceWhereOr.push({ employeeId: { in: exactEmployeeIds } });
      attendanceWhereOr.push(
        ...exactEmployeeIds
          .filter((id) => /^[0-9]+$/.test(id))
          .map((id) => ({ employeeId: { contains: id } })),
      );
    }
    if (employeeNames.length) {
      attendanceWhereOr.push(...employeeNames.map((name) => ({ employeeName: { contains: String(name).trim() } })));
    }

    // If userIds provided, look up their employeeIds/names to include
    let users: Array<{ id: string; employeeId?: string | null; name?: string | null; basicSalary?: number | null }> = [];
    if (userIds.length) {
      users = await prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, employeeId: true, name: true, basicSalary: true } });
      const empIdsFromUsers = users.map((u) => u.employeeId).filter(Boolean) as string[];
      const normalizedIdsFromUsers = Array.from(new Set(empIdsFromUsers.map(normalizeEmployeeId).filter(Boolean) as string[]));
      const namesFromUsers = users.map((u) => u.name).filter(Boolean) as string[];
      if (normalizedIdsFromUsers.length) {
        attendanceWhereOr.push({ employeeId: { in: normalizedIdsFromUsers } });
        attendanceWhereOr.push({ employeeId: { in: empIdsFromUsers } });
      }
      if (namesFromUsers.length) {
        attendanceWhereOr.push(...namesFromUsers.map((name) => ({ employeeName: { contains: String(name).trim() } })));
      }
    }

    // Also fetch users by employeeIds or names so we can map to user.id
    const usersByEmpOrName = await prisma.user.findMany({
      where: {
        OR: [
          ...(rawEmployeeIds.length ? [{ employeeId: { in: rawEmployeeIds } }] : []),
          ...(normalizedEmployeeIds.length ? [{ employeeId: { in: normalizedEmployeeIds } }] : []),
          ...(normalizedEmployeeIds.length
            ? normalizedEmployeeIds
                .filter((id) => /^[0-9]+$/.test(id))
                .map((id) => ({ employeeId: { contains: id } }))
            : []),
          ...(employeeNames.length
            ? employeeNames.map((name) => ({ name: { contains: String(name).trim() } }))
            : []),
        ],
      },
      select: { id: true, employeeId: true, name: true, basicSalary: true },
    });
    users = [...users, ...usersByEmpOrName];
    const userMap = new Map(users.map((u) => [u.id, u]));
    users = Array.from(userMap.values());

    const rows = await prisma.fingerprintAttendanceRecord.findMany({
      where: {
        OR: attendanceWhereOr,
        date: { gte, lte },
      },
      select: { employeeId: true, employeeName: true, checkInTime: true, checkOutTime: true, status: true, deductionAmount: true },
    });

    const salaryByEmployeeId = new Map<string, number | undefined>();
    const userIdByEmployeeId = new Map<string, string>();
    const userIdByEmployeeNumeric = new Map<string, string>();
    const userIdByName = new Map<string, string>();
    const rowTotalsByKey: Record<string, { total: number; arrival: number; departure: number }> = {};

    for (const user of users) {
      if (user.employeeId) {
        const rawId = String(user.employeeId);
        const normalized = normalizeEmployeeId(rawId);
        const salary = user.basicSalary ?? undefined;
        if (normalized) {
          salaryByEmployeeId.set(normalized, salary);
          userIdByEmployeeNumeric.set(normalized, user.id);
        }
        userIdByEmployeeId.set(rawId, user.id);
        salaryByEmployeeId.set(rawId, salary);
      }
      if (user.name) {
        userIdByName.set(String(user.name).trim().toLowerCase(), user.id);
      }
    }

    const leaveAdjustmentsByUser: Record<string, number> = {};
    for (const r of rows) {
      const normalizedName = r.employeeName ? String(r.employeeName).trim().toLowerCase() : undefined;
      const normalizedEmployeeId = normalizeEmployeeId(r.employeeId);
      const id = normalizedEmployeeId ?? String(r.employeeId ?? r.employeeName ?? "");
      const basic = Number(salaryByEmployeeId.get(normalizedEmployeeId ?? String(r.employeeId ?? "")) ?? 0) || undefined;
      const deduction = computeOfficeTimeDeduction(r.checkInTime as any, r.checkOutTime as any, basic, r.status);
      const computedTotal = Number(deduction.deductionAmount ?? 0);
      const arrivalDeduction = Number(deduction.arrivalDeductionAmount ?? 0);
      const departureDeduction = Number(deduction.departureDeductionAmount ?? 0);
      // Always use computed deduction totals from attendance records for the
      // selected date range. Do NOT fall back to any previously stored
      // `deductionAmount` value, since we want the UI summary to reflect
      // the actual attendance-derived deductions inside the range.
      const totalValue = computedTotal;

      // add to map keyed by attendance row key for fallback
      map[id] = (map[id] ?? 0) + totalValue;
      arrivalMap[id] = (arrivalMap[id] ?? 0) + arrivalDeduction;
      departureMap[id] = (departureMap[id] ?? 0) + departureDeduction;
      rowTotalsByKey[id] = {
        total: (rowTotalsByKey[id]?.total ?? 0) + totalValue,
        arrival: (rowTotalsByKey[id]?.arrival ?? 0) + arrivalDeduction,
        departure: (rowTotalsByKey[id]?.departure ?? 0) + departureDeduction,
      };

      let uid: string | undefined;
      if (typeof r.employeeId === 'string') {
        uid = userIdByEmployeeId.get(r.employeeId);
        if (!uid && normalizedEmployeeId) uid = userIdByEmployeeNumeric.get(normalizedEmployeeId);
      }
      if (!uid && normalizedName) uid = userIdByName.get(normalizedName);
      if (uid) {
        map[uid] = (map[uid] ?? 0) + totalValue;
        arrivalMap[uid] = (arrivalMap[uid] ?? 0) + arrivalDeduction;
        departureMap[uid] = (departureMap[uid] ?? 0) + departureDeduction;
      }
      // If attendance status indicates partial, add 0.5 casual leave to the matching user
      const normalizedStatus = String(r.status ?? '').trim().toLowerCase();
      if (normalizedStatus === 'partial') {
        const targetUid = uid ?? (normalizedEmployeeId ? userIdByEmployeeNumeric.get(normalizedEmployeeId) : undefined);
        if (targetUid) leaveAdjustmentsByUser[targetUid] = (leaveAdjustmentsByUser[targetUid] ?? 0) + 0.5;
      }
    }

    // build totals per user id from the map (we ensured map contains entries keyed by user.id earlier)
    const totalsByUser: Record<string, number> = {};
    const arrivalTotalsByUser: Record<string, number> = {};
    const departureTotalsByUser: Record<string, number> = {};
    for (const u of users) {
      totalsByUser[u.id] = Number(map[u.id] ?? 0);
      arrivalTotalsByUser[u.id] = Number(arrivalMap[u.id] ?? 0);
      departureTotalsByUser[u.id] = Number(departureMap[u.id] ?? 0);
    }

    // include grand total using per-row totals, avoiding duplicate counting across user and fallback keys
    const totalSum = Object.values(rowTotalsByKey).reduce((s, v) => s + Number(v.total ?? 0), 0);
    const arrivalSum = Object.values(rowTotalsByKey).reduce((s, v) => s + Number(v.arrival ?? 0), 0);
    const departureSum = Object.values(rowTotalsByKey).reduce((s, v) => s + Number(v.departure ?? 0), 0);
    const totalSumByUser = Object.values(totalsByUser).reduce((s, v) => s + Number(v ?? 0), 0);

    return NextResponse.json({ ok: true, data: { map, totalsByUser, totalSum, totalSumByUser, arrivalDeductionMap: arrivalMap, departureDeductionMap: departureMap, arrivalDeductionTotalsByUser: arrivalTotalsByUser, departureDeductionTotalsByUser: departureTotalsByUser, arrivalSum, departureSum, leaveAdjustmentsByUser } });
  } catch (err: any) {
    console.error("/api/hr-admin/salary/late-fund error", err);
    return NextResponse.json({ ok: false, error: err?.message ?? String(err) }, { status: 500 });
  }
}
