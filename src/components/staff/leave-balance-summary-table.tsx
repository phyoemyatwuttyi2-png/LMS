"use client";

import { useState, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { ChevronUp, ChevronDown, ChevronsUpDown, Search } from "lucide-react";
import { getLeaveTypeDisplayName } from "@/lib/leaveEntitlements";

type LeaveBalance = {
  id: string;
  leaveType: string;
  allocatedDays: number;
  usedDays: number;
  remainingDays: number;
  carriedForward: number;
};

type LeaveRequestItem = {
  id: string;
  leaveType: string;
  totalDays: number;
  status: string;
  startDate?: string | Date;
  endDate?: string | Date;
};

interface LeaveBalanceSummaryTableProps {
  leaveBalances: LeaveBalance[];
  requests: LeaveRequestItem[];
}

type SortKey = "leaveType" | "allocatedDays" | "usedDays" | "remainingDays";
type SortDir = "asc" | "desc" | null;

function normalizeLeaveType(leaveType: string | null | undefined) {
  const normalized = (leaveType ?? "").toString().trim().toUpperCase();
  if (!normalized) return "";
  return normalized === "UNPAID" ? "UNPAID" : normalized;
}

function getDeductionLeaveType(leaveType: string | null | undefined) {
  const normalized = normalizeLeaveType(leaveType);
  if (normalized === "EMERGENCY") return "CASUAL";
  return normalized;
}

function normalizeRequestStatus(status: string | null | undefined) {
  return (status ?? "").toString().trim().toUpperCase();
}

function getStatus(remaining: number, allocated: number): { label: string; variant: "success" | "warning" | "danger" } {
  if (remaining <= 0) return { label: "Exhausted", variant: "danger" };
  if (allocated > 0 && remaining / allocated <= 0.2) return { label: "Low Balance", variant: "warning" };
  return { label: "Available", variant: "success" };
}

export function LeaveBalanceSummaryTable({ leaveBalances, requests }: LeaveBalanceSummaryTableProps) {
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("leaveType");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : d === "desc" ? null : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const approvedTotalsByType = useMemo(() => {
    const start = startDate ? new Date(startDate) : null;
    const end = endDate ? new Date(endDate) : null;
    const isRangeValid = start instanceof Date && !Number.isNaN(start.getTime()) && end instanceof Date && !Number.isNaN(end.getTime());
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    const totals = new Map<string, number>();
    for (const request of requests) {
      if (normalizeRequestStatus(request.status) !== "APPROVED") continue;
      const leaveType = getDeductionLeaveType(request.leaveType);
      if (!leaveType) continue;

      const requestStart = request.startDate ? new Date(request.startDate) : null;
      const requestEnd = request.endDate ? new Date(request.endDate) : null;

      if (isRangeValid && requestStart && requestEnd) {
        if (requestStart > end || requestEnd < start) continue;
      }

      if (!isRangeValid && leaveType === "UNPAID_MEDICAL" && requestStart && requestEnd) {
        if (requestStart > monthEnd || requestEnd < monthStart) continue;
      }

      totals.set(leaveType, (totals.get(leaveType) ?? 0) + Number(request.totalDays ?? 0));
    }
    return totals;
  }, [requests, startDate, endDate]);

  const displayBalances = useMemo(() => {
    return leaveBalances.map((lb) => {
      const normalizedBalanceType = normalizeLeaveType(lb.leaveType);
      const approvedDays = approvedTotalsByType.get(normalizedBalanceType);
      const isUnpaid = normalizedBalanceType === "UNPAID_MEDICAL";
      const monthlyEntitlement = 30;
      const usedDays = approvedDays !== undefined ? approvedDays : lb.usedDays;
      const remainingDays = isUnpaid
        ? Math.max(0, monthlyEntitlement - usedDays)
        : Math.max(0, lb.allocatedDays + lb.carriedForward - usedDays);
      return {
        ...lb,
        leaveType: normalizedBalanceType,
        allocatedDays: isUnpaid ? monthlyEntitlement : lb.allocatedDays,
        displayName: getLeaveTypeDisplayName(normalizedBalanceType),
        computedUsedDays: usedDays,
        computedRemainingDays: remainingDays,
      };
    });
  }, [leaveBalances, approvedTotalsByType]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return displayBalances.filter((lb) => lb.leaveType.toLowerCase().includes(q));
  }, [displayBalances, search]);

  const sorted = useMemo(() => {
    if (!sortDir) return filtered;
    return [...filtered].sort((a, b) => {
      const av = sortKey === "usedDays" ? a.computedUsedDays : sortKey === "remainingDays" ? a.computedRemainingDays : a[sortKey];
      const bv = sortKey === "usedDays" ? b.computedUsedDays : sortKey === "remainingDays" ? b.computedRemainingDays : b[sortKey];
      if (typeof av === "string" && typeof bv === "string")
        return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
      return sortDir === "asc" ? (av as number) - (bv as number) : (bv as number) - (av as number);
    });
  }, [filtered, sortKey, sortDir]);

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col || !sortDir) return <ChevronsUpDown className="ml-1 inline h-3.5 w-3.5 opacity-40" />;
    return sortDir === "asc"
      ? <ChevronUp className="ml-1 inline h-3.5 w-3.5 text-primary" />
      : <ChevronDown className="ml-1 inline h-3.5 w-3.5 text-primary" />;
  };

  return (
    <Card className="overflow-hidden shadow-md">
      <CardHeader className="border-b border-border/60 bg-card pb-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg font-semibold">Leave Balance Summary</CardTitle>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Your leave entitlements and usage at a glance
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <label htmlFor="leave-balance-start-date" className="text-sm text-muted-foreground">Start</label>
              <input
                id="leave-balance-start-date"
                aria-label="Start date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none ring-offset-background transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="leave-balance-end-date" className="text-sm text-muted-foreground">End</label>
              <input
                id="leave-balance-end-date"
                aria-label="End date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none ring-offset-background transition focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
            <button
              type="button"
              onClick={() => { setStartDate(""); setEndDate(""); }}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition hover:border-primary hover:text-primary"
            >
              Reset
            </button>
          </div>

          {/* Search */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search leave type…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none ring-offset-background transition focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder:text-muted-foreground"
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/60 bg-muted/40">
                {(
                  [
                    { key: "leaveType" as SortKey, label: "Leave Type" },
                    { key: "allocatedDays" as SortKey, label: "Total Entitlement" },
                    { key: "usedDays" as SortKey, label: "Leave Taken" },
                    { key: "remainingDays" as SortKey, label: "Remaining Balance" },
                  ] as { key: SortKey; label: string }[]
                ).map(({ key, label }) => (
                  <th
                    key={key}
                    onClick={() => handleSort(key)}
                    className="cursor-pointer select-none px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {label}
                    <SortIcon col={key} />
                  </th>
                ))}
                <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center text-sm text-muted-foreground">
                    No leave balance records found.
                  </td>
                </tr>
              ) : (
                sorted.map((lb, idx) => {
                  const usedDays = lb.computedUsedDays ?? lb.usedDays;
                  const remainingDays = lb.computedRemainingDays ?? Math.max(0, lb.allocatedDays + lb.carriedForward - usedDays);
                  const { label, variant } = getStatus(remainingDays, lb.allocatedDays);
                  const pct = lb.allocatedDays > 0 ? Math.round((usedDays / lb.allocatedDays) * 100) : 0;

                  return (
                    <tr
                      key={lb.id}
                      className={`group border-b border-border/40 transition-colors hover:bg-primary/5 ${
                        idx % 2 === 0 ? "bg-background" : "bg-muted/20"
                      }`}
                    >
                      {/* Leave Type */}
                      <td className="px-5 py-4">
                        <span className="font-semibold text-foreground">{lb.displayName ?? lb.leaveType}</span>
                      </td>

                      {/* Total Entitlement */}
                      <td className="px-5 py-4 text-foreground/80">
                        {lb.allocatedDays} days
                      </td>

                      {/* Leave Taken + progress bar */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-foreground/80">{usedDays} days</span>
                          <div className="h-1.5 w-16 overflow-hidden rounded-full bg-border">
                            <div
                              className={`h-full rounded-full transition-all ${
                                variant === "danger"
                                  ? "bg-destructive"
                                  : variant === "warning"
                                  ? "bg-amber-500"
                                  : "bg-success"
                              }`}
                              style={{ width: `${Math.min(pct, 100)}%` }}
                            />
                          </div>
                          <span className="text-xs text-muted-foreground">{pct}%</span>
                        </div>
                      </td>

                      {/* Remaining Balance */}
                      <td className="px-5 py-4">
                        <span
                          className={`font-semibold ${
                            variant === "danger"
                              ? "text-destructive"
                              : variant === "warning"
                              ? "text-amber-600"
                              : "text-success"
                          }`}
                        >
                          {remainingDays} days
                        </span>
                      </td>

                      {/* Status Badge */}
                      <td className="px-5 py-4">
                        <Badge variant={variant}>{label}</Badge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
