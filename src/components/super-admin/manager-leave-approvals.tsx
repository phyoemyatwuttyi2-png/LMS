"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import StatusBadge from "./status-badge";

type LeaveRequest = any;

export default function ManagerLeaveApprovals({ globalQ, globalStatus }: { globalQ?: string; globalStatus?: string } = {}) {
  const [items, setItems] = useState<LeaveRequest[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [total, setTotal] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [q, setQ] = useState("");
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedRejectId, setSelectedRejectId] = useState<string | null>(null);
  const [modalReason, setModalReason] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('pageSize', String(pageSize));
      if (statusFilter) params.set('status', statusFilter);
      if (q) params.set('q', q);
      const res = await fetch('/api/super-admin/manager/leave/list?' + params.toString());
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Failed to load');
      setItems(Array.isArray(json.data) ? json.data : []);
      setTotal(typeof json.total === 'number' ? json.total : null);
    } catch (e: any) { setError(e.message || String(e)); }
  }

  useEffect(() => { load(); }, [page, statusFilter, q]);

  useEffect(() => {
    if (typeof globalQ !== 'undefined') setQ(globalQ);
  }, [globalQ]);

  useEffect(() => {
    if (typeof globalStatus !== 'undefined') setStatusFilter(globalStatus);
  }, [globalStatus]);

  async function decide(id: string, action: string, reason?: string) {
    setLoadingId(id);
    setError(null);
    setModalError(null);
    try {
      if (action === "REJECT" && !reason?.trim()) {
        throw new Error("Reason is required to reject a request.");
      }
      const res = await fetch('/api/super-admin/manager/leave/decision', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ requestId: id, action, reason: reason?.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Failed');
      await load();
      closeRejectModal();
    } catch (e: any) {
      const message = e.message || String(e);
      if (action === "REJECT") setModalError(message);
      else setError(message);
    }
    setLoadingId(null);
  }

  function openRejectModal(id: string) {
    setSelectedRejectId(id);
    setModalReason("");
    setModalError(null);
  }

  function closeRejectModal() {
    setSelectedRejectId(null);
    setModalReason("");
    setModalError(null);
  }

  return (
    <div>
      <div className="mb-4 flex flex-col gap-4 rounded-3xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold">Manager Leave Approvals</h2>
          <p className="text-sm text-slate-500">Review pending manager-created leave requests with clear actions.</p>
        </div>
        <div className="grid w-full gap-3 sm:auto-cols-fr sm:grid-cols-3">
          <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search by name or leave type" className="min-w-0" />
          <Select value={statusFilter || ""} onChange={(e) => { setStatusFilter(e.target.value || undefined); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="DRAFT">Draft</option>
          </Select>
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
            <span>Showing</span>
            <span className="font-semibold">{total !== null ? `${Math.min((page-1)*pageSize+1, total)}-${Math.min(page*pageSize, total)} of ${total}` : '–'}</span>
          </div>
        </div>
      </div>
      {error ? <div className="rounded-3xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 mb-4">{error}</div> : null}
      <div className="space-y-4">
        {items.map((it) => (
          <div key={it.id} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-base font-semibold text-slate-900">{it.user?.name ?? it.userId}</p>
                <p className="text-sm text-slate-500">{it.leaveType} • {it.totalDays} day(s)</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge status={it.status} />
                {it.status === 'PENDING' ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="default" disabled={loadingId===it.id} onClick={() => decide(it.id, 'APPROVE')}>Approve</Button>
                      <Button size="sm" variant="outline" disabled={loadingId===it.id} onClick={() => openRejectModal(it.id)}>Reject</Button>
                    </div>
                  </div>
                ) : null}
                {it.status === 'REJECTED' && it.rejectionReason ? (
                  <div className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-900">
                    <p className="font-semibold">Rejection reason</p>
                    <p>{it.rejectionReason}</p>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>
      <Dialog
        open={Boolean(selectedRejectId)}
        onClose={closeRejectModal}
        title="Reject leave request"
        description="Enter a reason before rejecting this manager-submitted leave request."
        size="sm"
      >
        <div className="space-y-4">
          <div>
            <label htmlFor="reject-reason" className="block text-sm font-medium text-slate-700">Reason description</label>
            <textarea
              id="reject-reason"
              value={modalReason}
              onChange={(e) => setModalReason(e.target.value)}
              className="mt-2 min-h-[120px] w-full rounded-2xl border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              placeholder="Describe why this request should be rejected"
            />
          </div>
          {modalError ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{modalError}</div> : null}
          <div className="flex flex-wrap gap-2 justify-end">
            <Button size="sm" variant="secondary" onClick={closeRejectModal}>Cancel</Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={loadingId === selectedRejectId || !modalReason.trim()}
              onClick={() => selectedRejectId ? decide(selectedRejectId, 'REJECT', modalReason) : undefined}
            >
              Confirm reject
            </Button>
          </div>
        </div>
      </Dialog>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-slate-500">Page {page}</div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={page<=1} onClick={() => setPage((p) => Math.max(1, p-1))}>Previous</Button>
          <Button size="sm" variant="secondary" disabled={total !== null && page * pageSize >= total} onClick={() => setPage((p) => p+1)}>Next</Button>
        </div>
      </div>
    </div>
  );
}
