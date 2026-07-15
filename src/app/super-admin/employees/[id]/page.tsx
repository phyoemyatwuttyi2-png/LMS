import fs from "fs/promises";
import path from "path";
import { notFound } from "next/navigation";
import { formatDate, formatDateTime } from "@/lib/utils";
import { getEmployeeLeaveHistory } from "@/app/actions/superAdmin/reports";
import { getMonthlyAttendanceSummary } from "@/lib/attendance-summary";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";

export const metadata = {
  title: "Employee Profile | Super Admin",
};

type AttendanceRecord = {
  date?: string;
  clockIn?: string;
  clockOut?: string;
  lateMinutes?: number;
  absent?: boolean;
  status?: string;
  notes?: string;
};

function parseAttendanceDate(value: unknown): Date | null {
  if (!value) return null;
  const text = String(value).trim();
  const direct = new Date(text);
  if (!Number.isNaN(direct.getTime())) return direct;

  const parts = text.split(/[\/\-.]/).map((part) => part.trim());
  if (parts.length === 3) {
    const [a, b, c] = parts;
    const candidate = c.length === 4 ? `${c}-${b.padStart(2, "0")}-${a.padStart(2, "0")}` : `${a}-${b.padStart(2, "0")}-${c.padStart(2, "0")}`;
    const parsed = new Date(candidate);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }

  return null;
}

function normalizeAttendanceRow(row: any): AttendanceRecord | null {
  const date = row.date ?? row.Date ?? row["Attendance Date"] ?? row["Date"];
  const parsedDate = parseAttendanceDate(date);
  if (!parsedDate) return null;

  return {
    date: parsedDate.toISOString().slice(0, 10),
    clockIn: row.clockIn ?? row["Clock In"] ?? row.In ?? row["Check In"] ?? "",
    clockOut: row.clockOut ?? row["Clock Out"] ?? row.Out ?? row["Check Out"] ?? "",
    lateMinutes:
      typeof row.lateMinutes === "number"
        ? row.lateMinutes
        : Number(row.lateMinutes ?? row.Late ?? row["Late Minutes"] ?? 0) || 0,
    absent:
      typeof row.absent === "boolean"
        ? row.absent
        : [row.absent, row.Absent, row.Absence].some((value) =>
            ["true", "yes", "present", "p", "1"].includes(String(value ?? "").trim().toLowerCase())
          )
        ? true
        : false,
    status: row.status ?? row.Status ?? row.Note ?? "",
    notes: row.notes ?? row.Note ?? "",
  };
}

async function loadPersistedAttendance(userId: string): Promise<AttendanceRecord[]> {
  try {
    const attendancePath = path.join(process.cwd(), "data", "attendance", `${userId}.json`);
    const raw = await fs.readFile(attendancePath, "utf8");
    const parsed = JSON.parse(raw || "null");
    const rows = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.attendance)
      ? parsed.attendance
      : [];

    return rows
      .map(normalizeAttendanceRow)
      .filter((record: AttendanceRecord | null): record is AttendanceRecord => record !== null)
      .sort((a: AttendanceRecord, b: AttendanceRecord) => b.date!.localeCompare(a.date!));
  } catch {
    return [];
  }
}

export default async function SuperAdminEmployeeProfilePage({ params }: { params: { id: string } }) {
  const user = await getEmployeeLeaveHistory(params.id);
  if (!user) {
    notFound();
  }

  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthlySummary = await getMonthlyAttendanceSummary(currentMonth);
  const employeeSummary = monthlySummary?.employeeSummaries.find(
    (row: { employeeId?: string; name?: string }) => row.employeeId === user.employeeId || row.name === user.name
  );

  type EmployeeSummaryRow = {
    date?: string;
    clockIn?: string;
    clockOut?: string;
    lateMinutes?: number;
    absent?: boolean;
    status?: string;
    notes?: string;
  };
  const attendanceRecords = await loadPersistedAttendance(user.id);
  const recentAttendance = attendanceRecords.slice(0, 8);

  const presentDays = employeeSummary?.presentDays ?? 0;
  const absentDays = employeeSummary?.absentDays ?? 0;
  const lateDays = employeeSummary?.lateCount ?? 0;
  const totalLateMinutes = employeeSummary?.totalLateMinutes ?? 0;
  const totalWorkHours = employeeSummary?.totalWorkHours ?? 0;
  const totalOtHours = employeeSummary?.totalOtHours ?? 0;
  const onTimeRate = presentDays > 0 ? Math.max(0, Math.min(100, Math.round(((presentDays - lateDays) / presentDays) * 100))) : null;
  const absenceRate = employeeSummary?.daysRecorded ? Math.round((absentDays / employeeSummary.daysRecorded) * 100) : null;
  const frequentLate = lateDays >= 3;
  const frequentAbsent = absentDays >= 2;

  return (
    <div className="space-y-8">
      <div className="rounded-[2rem] border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Employee Profile</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-900">{user.name}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">
              Review live attendance trends, monthly performance, and employee activity beyond the CV.
            </p>
          </div>

          <div className="space-y-2 text-right">
            <p className="text-sm text-slate-400">Employee ID</p>
            <p className="text-2xl font-semibold text-slate-900">{user.employeeId}</p>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-400">Current month</p>
            <p className="text-lg font-semibold text-slate-900">{currentMonth}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.9fr]">
        <section className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5 shadow-sm">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Present</p>
              <p className="mt-3 text-3xl font-semibold text-slate-900">{presentDays}</p>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5 shadow-sm">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Absent</p>
              <p className="mt-3 text-3xl font-semibold text-slate-900">{absentDays}</p>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5 shadow-sm">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Late</p>
              <p className="mt-3 text-3xl font-semibold text-slate-900">{lateDays}</p>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5 shadow-sm">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-500">On-time</p>
              <p className="mt-3 text-3xl font-semibold text-slate-900">{onTimeRate !== null ? `${onTimeRate}%` : "N/A"}</p>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Attendance overview</CardTitle>
            </CardHeader>
            <CardContent>
              {employeeSummary ? (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="space-y-2 rounded-3xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Recorded days</p>
                    <p className="text-2xl font-semibold text-slate-900">{employeeSummary.daysRecorded}</p>
                  </div>
                  <div className="space-y-2 rounded-3xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Holiday / weekend</p>
                    <p className="text-2xl font-semibold text-slate-900">{employeeSummary.holidayDays + employeeSummary.weekendDays}</p>
                  </div>
                  <div className="space-y-2 rounded-3xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Late minutes</p>
                    <p className="text-2xl font-semibold text-slate-900">{totalLateMinutes}</p>
                  </div>
                  <div className="space-y-2 rounded-3xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs uppercase tracking-[0.24em] text-slate-500">Absence rate</p>
                    <p className="text-2xl font-semibold text-slate-900">{absenceRate !== null ? `${absenceRate}%` : "N/A"}</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No monthly attendance summary was found for {currentMonth}. The latest available data is loaded from the system archives.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent attendance</CardTitle>
            </CardHeader>
            <CardContent>
              {recentAttendance.length === 0 ? (
                <p className="text-sm text-slate-500">No recent check-in data is available for this employee.</p>
              ) : (
                <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm">
                  <table className="min-w-full text-sm text-slate-700">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-4 py-3 text-left">Date</th>
                        <th className="px-4 py-3 text-left">Check in</th>
                        <th className="px-4 py-3 text-left">Check out</th>
                        <th className="px-4 py-3 text-left">Late</th>
                        <th className="px-4 py-3 text-left">Absent</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentAttendance.map((record) => (
                        <tr key={`${record.date}-${record.clockIn}-${record.clockOut}`} className="border-t border-slate-200 even:bg-white">
                          <td className="px-4 py-3">{record.date ? formatDate(record.date) : "—"}</td>
                          <td className="px-4 py-3">{record.clockIn || "—"}</td>
                          <td className="px-4 py-3">{record.clockOut || "—"}</td>
                          <td className="px-4 py-3">{record.lateMinutes ?? 0}</td>
                          <td className="px-4 py-3">{record.absent ? "Yes" : "No"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Leave summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                {user.leaveBalances.length === 0 ? (
                  <p className="text-sm text-slate-500">No leave balances recorded.</p>
                ) : (
                  user.leaveBalances.map((balance) => (
                    <div key={balance.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-sm uppercase tracking-[0.24em] text-slate-500">{balance.leaveType}</p>
                      <p className="mt-2 text-2xl font-semibold text-slate-900">{balance.remainingDays}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-3">
                <p className="text-sm font-semibold text-slate-900">Recent requests</p>
                {user.leaveRequests.length === 0 ? (
                  <p className="text-sm text-slate-500">No leave requests on record.</p>
                ) : (
                  <div className="space-y-2">
                    {user.leaveRequests.slice(0, 4).map((request) => (
                      <p key={request.id} className="text-sm text-slate-700">
                        {request.leaveType} • {request.status} • {formatDate(request.startDate)} – {formatDate(request.endDate)}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </section>

        <aside className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Performance insights</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm text-slate-500">Attendance health</p>
                <p className="mt-2 text-2xl font-semibold text-slate-900">
                  {employeeSummary ? (absenceRate !== null && absenceRate <= 5 ? "Strong" : absenceRate !== null && absenceRate <= 15 ? "Satisfactory" : "Needs attention") : "Unknown"}
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  {employeeSummary ? "Based on current month attendance and lateness trends." : "No summary available for this month yet."}
                </p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-900">Late streak</p>
                  <Badge variant={frequentLate ? "destructive" : "secondary"}>
                    {frequentLate ? "Frequent" : "Moderate"}
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-slate-500">{lateDays} late check-ins this month.</p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-900">Absence trend</p>
                  <Badge variant={frequentAbsent ? "destructive" : "secondary"}>
                    {frequentAbsent ? "High" : "Low"}
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-slate-500">{absentDays} absent day(s) this month.</p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-900">Latest activity</p>
                <p className="mt-2 text-sm text-slate-500">{recentAttendance.length > 0 ? `Most recent check-in on ${formatDate(recentAttendance[0].date ?? "")}` : "No recent check-in history found."}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Employee metadata</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 text-sm text-slate-600">
              <div>
                <p className="font-medium text-slate-900">Email</p>
                <p>{user.email}</p>
              </div>
              <div>
                <p className="font-medium text-slate-900">Phone</p>
                <p>{user.phone ?? "Not provided"}</p>
              </div>
              <div>
                <p className="font-medium text-slate-900">Department</p>
                <p>{user.department?.name ?? "Unassigned"}</p>
              </div>
              <div>
                <p className="font-medium text-slate-900">Joined</p>
                <p>{user.joinDate ? formatDateTime(user.joinDate) : "Unknown"}</p>
              </div>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
