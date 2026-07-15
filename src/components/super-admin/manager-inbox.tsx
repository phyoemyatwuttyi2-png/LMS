"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import ManagerLeaveApprovals from "./manager-leave-approvals";
import ManagerReportsApprovals from "./manager-reports-approvals";
import ManagerOvertimeApprovals from "./manager-overtime-approvals";

function IconPeople() {
  return (<svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinejoin="round" strokeLinecap="round" strokeWidth="1.5" d="M17 20h5v-2a4 4 0 00-4-4h-1M9 20H4v-2a4 4 0 014-4h1m6-3a3 3 0 11-6 0 3 3 0 016 0z"/></svg>)
}

export default function ManagerInbox() {
  const [tab, setTab] = useState<'leave'|'reports'|'overtime'>('leave');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [sort, setSort] = useState('recent');
  const [counts, setCounts] = useState({ leave: 0, reports: 0, overtime: 0, total: 0, pending: 0, approved: 0, rejected: 0 });

  async function fetchCounts() {
    try {
      const make = async (url: string) => { const res = await fetch(url); const j = await res.json(); return res.ok ? (typeof j.total === 'number' ? j.total : 0) : 0 };
      const leave = await make('/api/super-admin/manager/leave/list?page=1&pageSize=1');
      const reports = await make('/api/super-admin/manager/reports/list?page=1&pageSize=1');
      const overtime = await make('/api/super-admin/manager/overtime/list?page=1&pageSize=1');
      const total = leave + reports + overtime;

      const pendingLeave = await make('/api/super-admin/manager/leave/list?page=1&pageSize=1&status=PENDING');
      const pendingReports = await make('/api/super-admin/manager/reports/list?page=1&pageSize=1&status=PENDING');
      const pendingOvertime = await make('/api/super-admin/manager/overtime/list?page=1&pageSize=1&status=PENDING');
      const pending = pendingLeave + pendingReports + pendingOvertime;

      const approvedLeave = await make('/api/super-admin/manager/leave/list?page=1&pageSize=1&status=APPROVED');
      const approvedReports = await make('/api/super-admin/manager/reports/list?page=1&pageSize=1&status=APPROVED');
      const approvedOvertime = await make('/api/super-admin/manager/overtime/list?page=1&pageSize=1&status=APPROVED');
      const approved = approvedLeave + approvedReports + approvedOvertime;

      const rejectedLeave = await make('/api/super-admin/manager/leave/list?page=1&pageSize=1&status=REJECTED');
      const rejectedReports = await make('/api/super-admin/manager/reports/list?page=1&pageSize=1&status=REJECTED');
      const rejectedOvertime = await make('/api/super-admin/manager/overtime/list?page=1&pageSize=1&status=REJECTED');
      const rejected = rejectedLeave + rejectedReports + rejectedOvertime;

      setCounts({ leave, reports, overtime, total, pending, approved, rejected });
    } catch (e) {
      // ignore
    }
  }

  useEffect(() => { fetchCounts(); }, []);

  useEffect(() => { setStatusFilter(undefined); setQ(''); }, [tab]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 shadow-sm"><IconPeople /></div>
            <div>
              <p className="text-sm font-medium text-slate-500">Total requests</p>
              <p className="text-3xl font-semibold text-slate-900">{counts.total}</p>
            </div>
          </div>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-yellow-50 text-yellow-600 shadow-sm"><svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path strokeWidth="1.5" d="M12 8v4l3 3"/></svg></div>
            <div>
              <p className="text-sm font-medium text-slate-500">Pending</p>
              <p className="text-3xl font-semibold text-slate-900">{counts.pending ?? 0}</p>
            </div>
          </div>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 shadow-sm"><svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path strokeWidth="1.5" d="M5 13l4 4L19 7"/></svg></div>
            <div>
              <p className="text-sm font-medium text-slate-500">Approved</p>
              <p className="text-3xl font-semibold text-slate-900">{counts.approved ?? 0}</p>
            </div>
          </div>
        </div>
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 shadow-sm"><svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path strokeWidth="1.5" d="M6 18L18 6M6 6l12 12"/></svg></div>
            <div>
              <p className="text-sm font-medium text-slate-500">Rejected</p>
              <p className="text-3xl font-semibold text-slate-900">{counts.rejected ?? 0}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="inline-flex overflow-hidden rounded-full border border-slate-200 bg-slate-100 shadow-sm">
            <Button size="sm" variant={tab === 'leave' ? 'default' : 'ghost'} onClick={() => setTab('leave')} className="rounded-none first:rounded-l-full last:rounded-r-full">Leave</Button>
            <Button size="sm" variant={tab === 'reports' ? 'default' : 'ghost'} onClick={() => setTab('reports')} className="rounded-none first:rounded-l-full last:rounded-r-full">Reports</Button>
            <Button size="sm" variant={tab === 'overtime' ? 'default' : 'ghost'} onClick={() => setTab('overtime')} className="rounded-none first:rounded-l-full last:rounded-r-full">Overtime</Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_auto_auto_auto] xl:grid-cols-[minmax(0,1fr)_auto_auto_auto_auto]">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, id or notes" className="min-w-0" />
            <Select value={statusFilter || ''} onChange={(e) => setStatusFilter(e.target.value || undefined)}>
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
            </Select>
            <Select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="recent">Most recent</option>
              <option value="oldest">Oldest</option>
            </Select>
            <Button size="sm" variant="secondary" onClick={fetchCounts}>Refresh</Button>
          </div>
        </div>

        <div className="mt-4">
          {tab === 'leave' && <ManagerLeaveApprovals globalQ={q} globalStatus={statusFilter} />}
          {tab === 'reports' && <ManagerReportsApprovals globalQ={q} globalStatus={statusFilter} />}
          {tab === 'overtime' && <ManagerOvertimeApprovals globalQ={q} globalStatus={statusFilter} />}
        </div>
      </div>
    </div>
  );
}


