export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { getEmployeeLeaveHistory } from "@/app/actions/superAdmin/reports";
import { formatDate } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = req.nextUrl.searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "userId required" }, { status: 400 });
  }

  const user = await getEmployeeLeaveHistory(userId);
  if (!user) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Leave History — ${user.name}</title>
<style>
  body { font-family: Arial, sans-serif; margin: 24px; max-width: 900px; }
  h1 { font-size: 22px; }
  .meta { color: #666; margin-bottom: 24px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
  th { background: #f4f4f5; }
  .balances { display: flex; gap: 12px; flex-wrap: wrap; margin: 16px 0; }
  .balance { background: #eff6ff; padding: 12px 16px; border-radius: 8px; }
</style>
</head>
<body>
  <h1>${user.name}</h1>
  <p class="meta">${user.email} · ${user.department?.name ?? "No department"}</p>
  <h2>Leave Balances</h2>
  <div class="balances">
    ${user.leaveBalances.map((b) => `
      <div class="balance">
        <strong>${b.leaveType}</strong><br>
        Remaining: ${b.remainingDays} / ${b.allocatedDays}
      </div>
    `).join("")}
  </div>
  <h2>Leave History</h2>
  <table>
    <thead><tr><th>Type</th><th>Period</th><th>Days</th><th>Status</th><th>Reason</th></tr></thead>
    <tbody>
      ${user.leaveRequests.map((r) => `
        <tr>
          <td>${r.leaveType}</td>
          <td>${formatDate(r.startDate)} – ${formatDate(r.endDate)}</td>
          <td>${r.totalDays}</td>
          <td>${r.status}</td>
          <td>${r.reason ?? "—"}</td>
        </tr>
      `).join("")}
    </tbody>
  </table>
</body>
</html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
