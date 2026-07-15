import { NextResponse } from "next/server";
import { readJson, writeJson } from "@/lib/json-store";

export async function POST(req: Request) {
  const body = await req.json();
  const { id, decision, by } = body;
  const list = await readJson("resignations.json", []);
  const item = list.find((r: any) => r.id === id);
  if (!item) return NextResponse.json({ error: "not found" }, { status: 404 });
  item.status = decision === "accept" ? "accepted" : "rejected";
  item.decisionBy = by ?? null;
  item.decisionAt = new Date().toISOString();
  await writeJson("resignations.json", list);
  return NextResponse.json(item);
}
