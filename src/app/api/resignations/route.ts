import { NextResponse } from "next/server";
import { readJson, writeJson, makeId } from "@/lib/json-store";

export async function GET() {
  const list = await readJson("resignations.json", []);
  return NextResponse.json(list);
}

export async function POST(req: Request) {
  const body = await req.json();
  const list = await readJson("resignations.json", []);
  const item = {
    id: makeId("resign"),
    employeeId: body.employeeId ?? null,
    name: body.name ?? null,
    department: body.department ?? null,
    reason: body.reason ?? null,
    lastDay: body.lastDay ?? null,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  await writeJson("resignations.json", list);
  return NextResponse.json(item, { status: 201 });
}
