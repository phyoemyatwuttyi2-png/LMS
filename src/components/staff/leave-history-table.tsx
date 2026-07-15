"use client";

import { useState, useTransition, useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cancelLeaveRequest } from "@/app/actions/staff/leave-request";
import { formatDate } from "@/lib/utils";
import { Trash2, Search, Filter } from "lucide-react";

type LeaveRequestItem = {
  id: string;
  leaveType: string;
  startDate: Date;
  endDate: Date;
  totalDays: number;
  reason: string | null;
  status: string;
  managerNotes: string | null;
  rejectionReason: string | null;
  rejectionRemarks: string | null;
  createdAt: Date;
};

export function LeaveHistoryTable({ initialRequests }: { initialRequests: LeaveRequestItem[] }) {
  const [requests, setRequests] = useState<LeaveRequestItem[]>(initialRequests);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [isPending, startTransition] = useTransition();

  const itemsPerPage = 5;

  // Clean manager notes function to strip legacy configuration tokens
  function getManagerComment(request: LeaveRequestItem) {
    if (request.rejectionRemarks) return request.rejectionRemarks;
    if (request.rejectionReason) return request.rejectionReason;
    if (request.managerNotes) {
      const cleaned = request.managerNotes
        .replace(/startHalf:[^;]+;/g, "")
        .replace(/endHalf:[^;]+;/g, "")
        .replace(/unrequested:[^;]+;/g, "")
        .replace(/managerId:[^;]+;/g, "")
        .trim();
      return cleaned || "—";
    }
    return "—";
  }

  // Handle request cancellation
  const handleCancel = async (id: string) => {
    if (!confirm("Are you sure you want to cancel this pending leave request?")) return;

    startTransition(async () => {
      try {
        const result = await cancelLeaveRequest(id);
        if (result.success) {
          setRequests((prev) => prev.filter((r) => r.id !== id));
        } else {
          alert("Failed to cancel request.");
        }
      } catch (err) {
        alert(err instanceof Error ? err.message : "Error cancelling request.");
      }
    });
  };

  // Filter and Search Logic
  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      const matchesSearch = r.leaveType.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            (r.reason ?? "").toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === "ALL" || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [requests, searchTerm, statusFilter]);

  // Pagination Logic
  const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);
  const paginatedRequests = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRequests.slice(start, start + itemsPerPage);
  }, [filteredRequests, currentPage]);

  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by type or reason..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2 max-w-xs">
          <Filter className="h-4 w-4 text-muted-foreground" />
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </Select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-3xl border border-slate-200 bg-white">
        <table className="data-table">
          <thead>
            <tr className="bg-slate-50/50">
              <th className="px-4 py-4 text-left text-sm font-semibold text-slate-700">Leave Type</th>
              <th className="px-4 py-4 text-left text-sm font-semibold text-slate-700">Start Date</th>
              <th className="px-4 py-4 text-left text-sm font-semibold text-slate-700">End Date</th>
              <th className="px-4 py-4 text-center text-sm font-semibold text-slate-700">Number of Days</th>
              <th className="px-4 py-4 text-left text-sm font-semibold text-slate-700">Submitted Date</th>
              <th className="px-4 py-4 text-left text-sm font-semibold text-slate-700">Status</th>
              <th className="px-4 py-4 text-left text-sm font-semibold text-slate-700">Manager Comment</th>
              <th className="px-4 py-4 text-center text-sm font-semibold text-slate-700">Action</th>
            </tr>
          </thead>
          <tbody>
            {paginatedRequests.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-slate-500">
                  No leave requests found.
                </td>
              </tr>
            ) : (
              paginatedRequests.map((r) => {
                let badgeVariant: "warning" | "success" | "danger" = "warning";
                if (r.status === "APPROVED") badgeVariant = "success";
                if (r.status === "REJECTED") badgeVariant = "danger";

                return (
                  <tr key={r.id} className="border-t border-slate-200 last:border-b-0 hover:bg-slate-50/50 transition">

                    <td className="px-4 py-4 text-sm font-semibold text-slate-900">{r.leaveType}</td>
                    <td className="px-4 py-4 text-sm text-slate-600">{formatDate(r.startDate)}</td>
                    <td className="px-4 py-4 text-sm text-slate-600">{formatDate(r.endDate)}</td>
                    <td className="px-4 py-4 text-center text-sm font-semibold text-slate-900">{r.totalDays}d</td>
                    <td className="px-4 py-4 text-sm text-slate-600 max-w-xs truncate" title={r.reason ?? ""}>
                      {r.reason ?? "—"}
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-500">{formatDate(r.createdAt)}</td>
                    <td className="px-4 py-4 text-sm">
                      <Badge variant={badgeVariant}>{r.status}</Badge>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-600 max-w-xs truncate" title={getManagerComment(r)}>
                      {getManagerComment(r)}
                    </td>
                    <td className="px-4 py-4 text-center text-sm">
                      {r.status === "PENDING" ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => handleCancel(r.id)}
                          className="h-8 w-8 p-0 border-destructive/20 text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Cancel</span>
                        </Button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between py-2 border-t border-slate-200">
          <span className="text-sm text-slate-500">
            Showing Page {currentPage} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
