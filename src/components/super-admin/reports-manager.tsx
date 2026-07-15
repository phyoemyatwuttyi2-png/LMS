"use client";

import { useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

type ReportData = {
  requests: {
    id: string;
    employeeName: string;
    email: string;
    department: string;
    leaveType: string;
    status: string;
    startDate: string;
    endDate: string;
    totalDays: number;
    reason: string | null;
    createdAt: string;
  }[];
  analytics: {
    byType: { type: string; count: number }[];
    byStatus: { status: string; count: number }[];
  };
};

type Dept = { id: string; name: string };
type Employee = { id: string; name: string; email: string };

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444"];

export function ReportsManager({
  initialData,
  departments,
  employees,
  defaultYear,
}: {
  initialData: ReportData;
  departments: Dept[];
  employees: Employee[];
  defaultYear: number;
}) {
  const [data, setData] = useState(initialData);
  const [year, setYear] = useState(String(defaultYear));
  const [month, setMonth] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(false);

  async function refresh() {
    setLoading(true);
    const params = new URLSearchParams({
      year,
      ...(month ? { month } : {}),
      ...(departmentId ? { departmentId } : {}),
      status,
    });
    const res = await fetch(`/api/super-admin/reports?${params}`);
    const json = await res.json();
    setData(json);
    setLoading(false);
  }

  function exportExcel() {
    const params = new URLSearchParams({ year, format: "excel", status, ...(month && { month }), ...(departmentId && { departmentId }) });
    window.open(`/api/super-admin/export?${params}`, "_blank");
  }

  function exportPdf() {
    const params = new URLSearchParams({ year, format: "pdf", status, ...(month && { month }), ...(departmentId && { departmentId }) });
    window.open(`/api/super-admin/export?${params}`, "_blank");
  }

  const statusVariant: Record<string, "warning" | "success" | "danger" | "muted"> = {
    PENDING: "warning",
    APPROVED: "success",
    REJECTED: "danger",
    CANCELLED: "muted",
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 p-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Year</label>
            <Select value={year} onChange={(e) => setYear(e.target.value)} className="w-28">
              {[defaultYear, defaultYear - 1].map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Month</label>
            <Select value={month} onChange={(e) => setMonth(e.target.value)} className="w-36">
              <option value="">All months</option>
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {new Date(2000, i).toLocaleString("en", { month: "short" })}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Department</label>
            <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="w-48">
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Status</label>
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-32">
              <option value="ALL">All</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </Select>
          </div>
          <Button onClick={refresh} disabled={loading}>{loading ? "Loading..." : "Apply filters"}</Button>
          <Button variant="outline" onClick={exportExcel}>
            <FileSpreadsheet className="mr-2 h-4 w-4" />
            Export Excel
          </Button>
          <Button variant="outline" onClick={exportPdf}>
            <Download className="mr-2 h-4 w-4" />
            Export PDF
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Leave by Type</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.analytics.byType}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="type" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Leave by Status</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.analytics.byStatus}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  label={({ status, count }) => `${status}: ${count}`}
                >
                  {data.analytics.byStatus.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Leave Reports ({data.requests.length} records)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-2 pr-3">Employee</th>
                  <th className="pb-2 pr-3">Department</th>
                  <th className="pb-2 pr-3">Type</th>
                  <th className="pb-2 pr-3">Period</th>
                  <th className="pb-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {data.requests.map((r) => (
                  <tr key={r.id} className="border-b">
                    <td className="py-2 pr-3">{r.employeeName}</td>
                    <td className="py-2 pr-3">{r.department}</td>
                    <td className="py-2 pr-3">{r.leaveType}</td>
                    <td className="py-2 pr-3 text-muted-foreground">
                      {formatDate(r.startDate)} – {formatDate(r.endDate)}
                    </td>
                    <td className="py-2">
                      <Badge variant={statusVariant[r.status] ?? "muted"}>{r.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Employee Leave History Lookup</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-2 text-sm text-muted-foreground">
            Select an employee to view their full leave history on the server.
          </p>
          <Select
            onChange={(e) => {
              if (e.target.value) {
                window.open(`/super-admin/employees/${e.target.value}`, "_blank");
              }
            }}
            className="max-w-md"
          >
            <option value="">Select employee...</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>{emp.name} — {emp.email}</option>
            ))}
          </Select>
        </CardContent>
      </Card>
    </div>
  );
}
