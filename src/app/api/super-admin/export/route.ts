export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { getLeaveReports } from "@/app/actions/superAdmin/reports";
import * as XLSX from "xlsx";
import { formatDate, formatDateTime } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = req.nextUrl;
  const format = searchParams.get("format") ?? "excel";
  const year = parseInt(searchParams.get("year") ?? String(new Date().getFullYear()));
  const month = searchParams.get("month") ? parseInt(searchParams.get("month")!) : undefined;
  const departmentId = searchParams.get("departmentId") ?? undefined;
  const status = searchParams.get("status") ?? "ALL";

  const { requests } = await getLeaveReports({ year, month, departmentId, status });

  const rows = requests.map((r) => ({
    Employee: r.employeeName,
    Email: r.email,
    Department: r.department,
    "Leave Type": r.leaveType,
    Status: r.status,
    "Start Date": formatDate(r.startDate),
    "End Date": formatDate(r.endDate),
    "Total Days": r.totalDays,
    Reason: r.reason ?? "",
    "Submitted At": formatDateTime(r.createdAt),
  }));

  if (format === "excel") {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Leave Report");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    return new NextResponse(buf, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="leave-report-${year}.xlsx"`,
      },
    });
  }

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Leave Report ${year}</title>
<style>
  body { font-family: Arial, sans-serif; margin: 24px; }
  h1 { font-size: 20px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
  th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
  th { background: #f4f4f5; }
</style>
</head>
<body>
  <h1>Skylark LMS — Leave Report ${year}${month ? ` / Month ${month}` : ""}</h1>
  <p>Generated: ${formatDateTime(new Date())}</p>
  <table>
    <thead><tr>
      ${Object.keys(rows[0] ?? { Employee: "" }).map((k) => `<th>${k}</th>`).join("")}
    </tr></thead>
    <tbody>
      ${rows.map((r) => `<tr>${Object.values(r).map((v) => `<td>${String(v).replace(/</g, "&lt;")}</td>`).join("")}</tr>`).join("")}
    </tbody>
  </table>
  <script>window.onload = () => window.print()</script>
</body>
</html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
