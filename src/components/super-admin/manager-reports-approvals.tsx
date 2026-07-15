"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import StatusBadge from "./status-badge";

export default function ManagerReportsApprovals({ globalQ, globalStatus }: { globalQ?: string; globalStatus?: string } = {}) {
  const [items, setItems] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [total, setTotal] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [q, setQ] = useState("");
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('pageSize', String(pageSize));
      if (statusFilter) params.set('status', statusFilter);
      if (q) params.set('q', q);
      const res = await fetch('/api/super-admin/manager/reports/list?' + params.toString());
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Failed to load');
      setItems(json.data || []);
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

  async function decide(id: string, action: string) {
    setLoadingId(id);
    setError(null);
    try {
      const res = await fetch('/api/super-admin/manager/reports/decision', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ reportId: id, action }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Failed');
      await load();
    } catch (e: any) { setError(e.message || String(e)); }
    setLoadingId(null);
  }

  return (
    <div>
      <div className="mb-4 flex flex-col gap-4 rounded-3xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold">Manager Reports</h2>
          <p className="text-sm text-slate-500">Approve or reject manager report submissions quickly.</p>
        </div>
        <div className="grid w-full gap-3 sm:auto-cols-fr sm:grid-cols-3">
          <Input value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="Search by name or title" className="min-w-0" />
          <Select value={statusFilter || ""} onChange={(e) => { setStatusFilter(e.target.value || undefined); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="SUBMITTED">Pending</option>
            <option value="SENT_TO_HR">Sent</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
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
                <p className="text-base font-semibold text-slate-900">{it.manager?.name ?? it.user?.name ?? it.userId}</p>
                <p className="text-sm text-slate-500">{it.title} {it.user ? `• For: ${it.user.name}` : ''}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge status={it.status} />
                {it.status !== 'APPROVED' ? (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="default" disabled={loadingId===it.id} onClick={() => decide(it.id, 'APPROVE')}>Approve</Button>
                    <Button size="sm" variant="outline" disabled={loadingId===it.id} onClick={() => decide(it.id, 'REJECT')}>Reject</Button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>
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
