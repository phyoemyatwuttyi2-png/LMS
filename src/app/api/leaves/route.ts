import { NextResponse } from "next/server";
import { readJson, writeJson, makeId } from "@/lib/json-store";

function matchesFilter(item: any, q: URLSearchParams) {
  if (q.get("employeeId") && item.employeeId !== q.get("employeeId")) return false;
  if (q.get("department") && item.department !== q.get("department")) return false;
  if (q.get("leaveType") && item.leaveType !== q.get("leaveType")) return false;
  if (q.get("status") && item.status !== q.get("status")) return false;
  if (q.get("approvedByManager")) {
    const val = q.get("approvedByManager") === "true";
    if (Boolean(item.managerApproved) !== val) return false;
  }
  // date range filter
  const start = q.get("startDate");
  const end = q.get("endDate");
  if (start || end) {
    const s = start ? new Date(start) : null;
    const e = end ? new Date(end) : null;
    const itemStart = new Date(item.startDate);
    const itemEnd = new Date(item.endDate);
    if (s && itemEnd < s) return false;
    if (e && itemStart > e) return false;
  }
  return true;
}

export async function GET(req: Request) {
  const list = await readJson("leaves.json", []);
  const url = new URL(req.url);
  const q = url.searchParams;
  const filtered = list.filter((l: any) => matchesFilter(l, q));
  return NextResponse.json(filtered);
}

export async function POST(req: Request) {
  const body = await req.json();
  const list = await readJson("leaves.json", []);
  const item = {
    id: makeId("leave"),
    employeeId: body.employeeId ?? null,
    name: body.name ?? null,
    department: body.department ?? null,
    leaveType: body.leaveType ?? null,
    startDate: body.startDate ?? null,
    endDate: body.endDate ?? null,
    duration: body.duration ?? null,
    status: body.status ?? "pending",
    managerApproved: Boolean(body.managerApproved ?? false),
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  await writeJson("leaves.json", list);
  return NextResponse.json(item, { status: 201 });
}
