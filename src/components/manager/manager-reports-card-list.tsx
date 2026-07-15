"use client";

import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatDate } from "@/lib/utils";

export type ManagerReportSummary = {
  id: string;
  title: string;
  reportType: string;
  status: string;
  createdAt: string;
};

export function ManagerReportsCardList({ reports }: { reports: ManagerReportSummary[] }) {
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((report) => {
      const matchesSearch =
        !q ||
        report.title.toLowerCase().includes(q) ||
        report.reportType.toLowerCase().includes(q) ||
        report.status.toLowerCase().includes(q);
      const matchesType = typeFilter === "ALL" || report.reportType === typeFilter;
      return matchesSearch && matchesType;
    });
  }, [reports, search, typeFilter]);

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-slate-200/10 bg-slate-50 p-5 shadow-sm shadow-slate-900/5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Submitted reports</p>
            <h2 className="mt-2 text-lg font-semibold text-slate-950">Track recent HR submissions</h2>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Input
              placeholder="Search title or status"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option value="ALL">All types</option>
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </Select>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredReports.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
            No reports submitted yet.
          </div>
        ) : (
          filteredReports.map((report) => (
            <div key={report.id} className="rounded-3xl border border-slate-200/10 bg-white p-5 shadow-sm shadow-slate-900/5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-slate-500">{report.reportType} report</p>
                  <h3 className="mt-2 text-lg font-semibold text-slate-950">{report.title}</h3>
                </div>
                <Badge variant={report.status === "SUBMITTED" ? "warning" : report.status === "APPROVED" ? "success" : "muted"}>
                  {report.status}
                </Badge>
              </div>
              <p className="mt-4 text-sm text-slate-600">Submitted on {formatDate(report.createdAt)}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
