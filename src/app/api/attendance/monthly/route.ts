import { NextResponse } from "next/server";
import { getMonthlyAttendanceSummary, buildMonthlyAttendanceSummaries } from "@/lib/attendance-summary";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const month = url.searchParams.get("month");
  if (!month) {
    try {
      const summaries = await buildMonthlyAttendanceSummaries();
      return NextResponse.json({ ok: true, summaries });
    } catch (error: any) {
      return NextResponse.json({ ok: false, error: String(error) }, { status: 500 });
    }
  }

  try {
    const summary = await getMonthlyAttendanceSummary(month);
    if (!summary) {
      return NextResponse.json({ ok: false, error: "Summary not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, summary });
  } catch (error: any) {
    return NextResponse.json({ ok: false, error: String(error) }, { status: 500 });
  }
}
