"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

export type HrReportItem = {
  id: string;
  title: string;
  description: string | null;
  reportType: string;
  reportingPeriodLabel?: string | null;
  status: string;
  filePath: string;
  createdAt: string;
  user: { name: string; email: string; employeeId: string; department?: string | null };
};

export function HrReportList({ initialReports }: { initialReports: HrReportItem[] }) {
  const [search, setSearch] = useState("");
  const [reportTypeFilter, setReportTypeFilter] = useState("ALL");
  const [managerFilter, setManagerFilter] = useState("ALL");
  const [departmentFilter, setDepartmentFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const managerOptions = useMemo(() => {
    const managers = initialReports.map((report) => report.user.name);
    return Array.from(new Set(managers)).sort();
  }, [initialReports]);

  const departmentOptions = useMemo(() => {
    const departments = initialReports.map((report) => report.user.department || "Unassigned");
    return Array.from(new Set(departments)).sort();
  }, [initialReports]);

  const filteredReports = useMemo(() => {
    const lowerSearch = search.trim().toLowerCase();
    return initialReports.filter((report) => {
      const matchesSearch =
        !lowerSearch ||
        report.title.toLowerCase().includes(lowerSearch) ||
        report.description?.toLowerCase().includes(lowerSearch) ||
        report.user.name.toLowerCase().includes(lowerSearch) ||
        report.user.email.toLowerCase().includes(lowerSearch) ||
        report.user.employeeId.toLowerCase().includes(lowerSearch) ||
        (report.user.department?.toLowerCase().includes(lowerSearch) ?? false);

      const matchesType = reportTypeFilter === "ALL" || report.reportType === reportTypeFilter;
      const matchesManager = managerFilter === "ALL" || report.user.name === managerFilter;
      const department = report.user.department || "Unassigned";
      const matchesDepartment = departmentFilter === "ALL" || department === departmentFilter;
      const createdAt = new Date(report.createdAt);
      const matchesStart = !startDate || createdAt >= new Date(startDate);
      const matchesEnd = !endDate || createdAt <= new Date(endDate);

      return matchesSearch && matchesType && matchesManager && matchesDepartment && matchesStart && matchesEnd;
    });
  }, [initialReports, search, reportTypeFilter, managerFilter, departmentFilter, startDate, endDate]);

  return (
    <div className="space-y-8">
      <div className="surface-card p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-muted-foreground">Manager reports</p>
            <h1 className="mt-2 text-3xl font-semibold text-foreground">Review submissions from managers</h1>
            <p className="mt-2 text-sm leading-7 text-muted-foreground">Search reports, filter by type, employee or department, and date range.</p>
          </div>

          <div className="grid w-full gap-3 sm:max-w-2xl sm:grid-cols-2 md:w-auto md:grid-cols-[minmax(180px,_280px)_minmax(180px,_280px)]">
            <Input
              placeholder="Search manager, id, or department"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Select value={reportTypeFilter} onChange={(event) => setReportTypeFilter(event.target.value)}>
                <option value="ALL">All types</option>
                <option value="DAILY">Daily</option>
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
              </Select>
              <Select value={managerFilter} onChange={(event) => setManagerFilter(event.target.value)}>
                <option value="ALL">All managers</option>
                {managerOptions.map((manager) => (
                  <option key={manager} value={manager}>
                    {manager}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} placeholder="From" />
          <Input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} placeholder="To" />
          <div className="flex items-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSearch("");
                setReportTypeFilter("ALL");
                setManagerFilter("ALL");
                setDepartmentFilter("ALL");
                setStartDate("");
                setEndDate("");
              }}
              className="w-full"
            >
              Reset filters
            </Button>
          </div>
        </div>
      </div>

      <div className="surface-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm text-foreground">
            <thead className="bg-secondary text-secondary-foreground">
              <tr>
                <th className="px-4 py-4">Title</th>
                <th className="px-4 py-4">Manager</th>
                <th className="px-4 py-4">Employee ID</th>
                <th className="px-4 py-4">Department</th>
                <th className="px-4 py-4">Type</th>
                <th className="px-4 py-4">Period</th>
                <th className="px-4 py-4">Submitted</th>
                <th className="px-4 py-4">Status</th>
                <th className="px-4 py-4">File</th>
              </tr>
            </thead>
            <tbody>
              {filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-secondary-foreground">
                    No reports match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredReports.map((report) => (
                  <tr key={report.id} className="border-t border-border last:border-b">
                    <td className="px-4 py-4 font-medium text-foreground">{report.title}</td>
                    <td className="px-4 py-4">
                      <p>{report.user.name}</p>
                      <p className="text-xs text-slate-500">{report.user.email}</p>
                    </td>
                    <td className="px-4 py-4 text-muted-foreground">{report.user.employeeId}</td>
                    <td className="px-4 py-4 text-muted-foreground">{report.user.department || "—"}</td>
                    <td className="px-4 py-4 uppercase text-secondary-foreground">{report.reportType}</td>
                    <td className="px-4 py-4 text-muted-foreground">{report.reportingPeriodLabel || "—"}</td>
                    <td className="px-4 py-4 text-muted-foreground">{formatDate(report.createdAt)}</td>
                    <td className="px-4 py-4">
                      <Badge
                        variant={
                          report.status === "SUBMITTED"
                            ? "warning"
                            : report.status === "APPROVED"
                            ? "success"
                            : "muted"
                        }
                      >
                        {report.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-4">
                      <a href={report.filePath} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary hover:text-primary/80">
                        View file
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
