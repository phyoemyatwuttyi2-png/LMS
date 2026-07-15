export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { getLeaveReports } from "@/app/actions/superAdmin/reports";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const year = parseInt(searchParams.get("year") ?? String(new Date().getFullYear()));
  const month = searchParams.get("month") ? parseInt(searchParams.get("month")!) : undefined;
  const departmentId = searchParams.get("departmentId") ?? undefined;
  const status = searchParams.get("status") ?? "ALL";

  const data = await getLeaveReports({ year, month, departmentId, status });
  return NextResponse.json(data);
}
