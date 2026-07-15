"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  Search,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from "lucide-react";

export type LeaveRequestRow = {
  id: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string | null;
  status: string;
  createdAt: string;
  manager?: { id: string; name: string } | null;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
};

type SortKey = "leaveType" | "startDate" | "endDate" | "totalDays" | "status" | "createdAt";
type SortDir = "asc" | "desc" | null;

function statusBadge(status: string): "success" | "warning" | "danger" | "muted" {
  if (status === "APPROVED") return "success";
  if (status === "REJECTED") return "danger";
  if (status === "PENDING") return "warning";
  return "muted";
}

function statusLabel(status: string) {
  if (status === "APPROVED") return "Approved";
  if (status === "REJECTED") return "Rejected";
  if (status === "PENDING") return "Pending";
  return status;
}

function fmtDate(str: string) {
  return new Date(str).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const PAGE_SIZES = [5, 10, 20];

interface Props {
  /** When provided (server-rendered page), skip the client fetch */
  initialRequests?: LeaveRequestRow[];
}

export function StaffLeaveHistoryPanel({ initialRequests }: Props) {
  const [requests, setRequests] = useState<LeaveRequestRow[]>(initialRequests ?? []);
  const [loading, setLoading] = useState(!initialRequests);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/leave/my-history");
      if (!res.ok) throw new Error("Failed to load history");
      const data = await res.json();
      setRequests(data);
    } catch {
      setError("Could not load leave history. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialRequests) {
      fetchHistory();
    }
  }, [fetchHistory, initialRequests]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : d === "desc" ? null : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(1);
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return requests.filter((r) => {
      const matchSearch =
        r.leaveType.toLowerCase().includes(q) ||
        (r.reason ?? "").toLowerCase().includes(q);
      const matchStatus = statusFilter === "ALL" || r.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [requests, search, statusFilter]);

  const sorted = useMemo(() => {
    if (!sortDir) return filtered;
    return [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === "number" && typeof bv === "number")
        return sortDir === "asc" ? av - bv : bv - av;
      return sortDir === "asc"
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const paginated = sorted.slice((page - 1) * pageSize, page * pageSize);

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col || !sortDir)
      return <ChevronsUpDown className="ml-1 inline h-3.5 w-3.5 opacity-40" />;
    return sortDir === "asc" ? (
      <ChevronUp className="ml-1 inline h-3.5 w-3.5 text-primary" />
    ) : (
      <ChevronDown className="ml-1 inline h-3.5 w-3.5 text-primary" />
    );
  };

  const columns: { key: SortKey; label: string }[] = [
    { key: "leaveType", label: "Leave Type" },
    { key: "startDate", label: "Start Date" },
    { key: "endDate", label: "End Date" },
    { key: "totalDays", label: "Number of Days" },
    { key: "status", label: "Status" },
    { key: "createdAt", label: "Submission Date" },
  ];

  return (
    <Card className="overflow-hidden shadow-md">
      {/* Header */}
      <CardHeader className="border-b border-border/60 bg-card pb-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="text-lg font-semibold">Leave Requests</CardTitle>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {requests.length} total record{requests.length !== 1 ? "s" : ""}
            </p>
          </div>
          <button
            onClick={fetchHistory}
            title="Refresh"
            className="self-start rounded-lg border border-border p-2 text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by leave type or reason…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder:text-muted-foreground"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-16 text-sm text-muted-foreground">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
            Loading leave history…
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-sm text-destructive">
            <p>{error}</p>
            <button
              onClick={fetchHistory}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
            >
              Retry
            </button>
          </div>
        )}

        {/* Table */}
        {!loading && !error && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/60 bg-muted/40">
                    {columns.map(({ key, label }) => (
                      <th
                        key={key}
                        onClick={() => handleSort(key)}
                        className="cursor-pointer select-none whitespace-nowrap px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {label}
                        <SortIcon col={key} />
                      </th>
                    ))}

                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Reviewed Date
                    </th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Reason
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-5 py-14 text-center text-sm text-muted-foreground">
                        No leave requests found.
                      </td>
                    </tr>
                  ) : (
                    paginated.map((r, idx) => (
                      <tr
                        key={r.id}
                        className={`border-b border-border/40 transition-colors hover:bg-primary/5 ${
                          idx % 2 === 0 ? "bg-background" : "bg-muted/20"
                        }`}
                      >
                        <td className="px-5 py-3.5 font-semibold text-foreground whitespace-nowrap">
                          {r.leaveType}
                        </td>
                        <td className="px-5 py-3.5 text-foreground/80 whitespace-nowrap">
                          {fmtDate(r.startDate)}
                        </td>
                        <td className="px-5 py-3.5 text-foreground/80 whitespace-nowrap">
                          {fmtDate(r.endDate)}
                        </td>
                        <td className="px-5 py-3.5 text-foreground/80 whitespace-nowrap">
                          {r.totalDays} {r.totalDays === 1 ? "day" : "days"}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <Badge variant={statusBadge(r.status)}>
                            {statusLabel(r.status)}
                          </Badge>
                        </td>

                        <td className="px-5 py-3.5 text-foreground/70 whitespace-nowrap">
                          {r.reviewedAt ? fmtDate(r.reviewedAt) : "—"}
                        </td>
                        <td className="px-5 py-3.5 text-foreground/70 whitespace-nowrap">
                          {fmtDate(r.createdAt)}
                        </td>
                        <td className="max-w-[200px] px-5 py-3.5 text-foreground/70">
                          <span className="block truncate" title={r.reason ?? "—"}>
                            {r.reason ?? "—"}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination footer */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-border/60 bg-muted/20 px-5 py-3 sm:flex-row">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span>Rows per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                  className="rounded-md border border-border bg-background px-2 py-1 text-sm outline-none focus:border-primary"
                >
                  {PAGE_SIZES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <span>
                  {sorted.length === 0
                    ? "No records"
                    : `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, sorted.length)} of ${sorted.length}`}
                </span>
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="ml-2 rounded-md p-1.5 transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                  .reduce<(number | "…")[]>((acc, p, i, arr) => {
                    if (i > 0 && p - (arr[i - 1] as number) > 1) acc.push("…");
                    acc.push(p);
                    return acc;
                  }, [])
                  .map((p, i) =>
                    p === "…" ? (
                      <span key={`ellipsis-${i}`} className="px-1">…</span>
                    ) : (
                      <button
                        key={p}
                        onClick={() => setPage(p as number)}
                        className={`min-w-[2rem] rounded-md px-2 py-1 text-sm transition-colors ${
                          page === p
                            ? "bg-primary font-medium text-primary-foreground"
                            : "text-foreground hover:bg-accent"
                        }`}
                      >
                        {p}
                      </button>
                    )
                  )}
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="rounded-md p-1.5 transition-colors hover:bg-accent disabled:pointer-events-none disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
