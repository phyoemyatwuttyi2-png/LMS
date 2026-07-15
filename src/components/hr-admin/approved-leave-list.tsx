"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatDate } from "@/lib/utils";

type ApprovedLeaveItem = {
  id: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string | null;
  status: string;
  user: { name: string; email: string };
};

export function ApprovedLeaveList({ initialRequests }: { initialRequests: ApprovedLeaveItem[] }) {
  const [search, setSearch] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const employeeOptions = useMemo(() => {
    const names = initialRequests.map((request) => request.user.name);
    return Array.from(new Set(names)).sort();
  }, [initialRequests]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return initialRequests.filter((request) => {
      const matchesEmployee = employeeFilter === "ALL" || request.user.name === employeeFilter;
      const matchesSearch =
        !query ||
        request.user.name.toLowerCase().includes(query) ||
        request.user.email.toLowerCase().includes(query) ||
        request.leaveType.toLowerCase().includes(query) ||
        (request.reason ?? "").toLowerCase().includes(query);

      const startsOnOrAfter = !startDate || new Date(request.startDate) >= new Date(startDate);
      const endsOnOrBefore = !endDate || new Date(request.endDate) <= new Date(endDate);

      return matchesEmployee && matchesSearch && startsOnOrAfter && endsOnOrBefore;
    });
  }, [initialRequests, search, employeeFilter, startDate, endDate]);

  return (
    <div className="space-y-8">
      <Card>
        <CardContent className="space-y-6 pt-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.35em] text-slate-500">Approved leave records</p>
              <h1 className="mt-2 text-3xl font-semibold text-slate-950">HR leave review</h1>
              <p className="mt-2 text-sm leading-7 text-slate-600">Search approved leave requests by employee or date range in a read-only view.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Input
              placeholder="Search employee, leave type, reason..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="min-w-[240px]"
            />
            <Select value={employeeFilter} onChange={(event) => setEmployeeFilter(event.target.value)}>
              <option value="ALL">All employees</option>
              {employeeOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </Select>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} placeholder="Start date" />
              <Input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} placeholder="End date" />
            </div>
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th className="px-4 py-4">Employee</th>
                <th className="px-4 py-4">Leave type</th>
                <th className="px-4 py-4">Period</th>
                <th className="px-4 py-4 text-center">Days</th>
                <th className="px-4 py-4">Notes</th>
                <th className="px-4 py-4">Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-500">
                    No approved leave records match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((request) => (
                  <tr key={request.id} className="border-t border-slate-200 last:border-b">
                    <td className="px-4 py-4">
                      <p className="font-medium text-slate-900">{request.user.name}</p>
                      <p className="text-xs text-slate-500">{request.user.email}</p>
                    </td>
                    <td className="px-4 py-4 text-slate-700">{request.leaveType}</td>
                    <td className="px-4 py-4 text-slate-700">
                      {formatDate(request.startDate)} — {formatDate(request.endDate)}
                    </td>
                    <td className="px-4 py-4 text-center text-slate-900 font-semibold">{request.totalDays}</td>
                    <td className="px-4 py-4 text-slate-600 max-w-xs truncate">{request.reason ?? "No reason provided"}</td>
                    <td className="px-4 py-4">
                      <Badge variant="success">{request.status}</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
