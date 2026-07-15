"use client";

import dynamic from "next/dynamic";
import { useState, useEffect } from "react";
import { differenceInCalendarDays } from 'date-fns';

const ManagerLeaveForm = dynamic(() => import("@/components/manager/ManagerLeaveForm"), { ssr: false });
function MyLeaveBalances() {
  const [balances, setBalances] = useState<any[]>([]);
  const [loadingBalances, setLoadingBalances] = useState(true);

  useEffect(() => {
    let mounted = true;
    setLoadingBalances(true);
    fetch('/api/leave/my-balances')
      .then((r) => r.json())
      .then((data) => { if (mounted) setBalances(Array.isArray(data) ? data : []); })
      .catch((err) => { console.error(err); if (mounted) setBalances([]); })
      .finally(() => { if (mounted) setLoadingBalances(false); });
    return () => { mounted = false; };
  }, []);

  if (loadingBalances) return <div className="p-4">Loading balances…</div>;

  return (
    <div>
      <h2 className="text-lg font-semibold mb-2">My Leave Balances</h2>
      <div className="overflow-x-auto bg-white rounded border">
        <table className="min-w-full text-left text-sm text-foreground">
          <thead className="bg-secondary text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Leave Type</th>
              <th className="px-4 py-3 text-center">Allocated</th>
              <th className="px-4 py-3 text-center">Used</th>
              <th className="px-4 py-3 text-center">Remaining</th>
              <th className="px-4 py-3 text-center">Carried Forward</th>
            </tr>
          </thead>
          <tbody>
            {balances.length === 0 ? (
              <tr><td colSpan={5} className="py-12 text-center text-muted-foreground">No leave balance records found.</td></tr>
            ) : (
              balances.map((b) => (
                <tr key={b.id} className="border-t border-border last:border-b hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{b.leaveType}</td>
                  <td className="px-4 py-3 text-center">{b.allocatedDays}</td>
                  <td className="px-4 py-3 text-center">{b.usedDays}</td>
                  <td className="px-4 py-3 text-center font-semibold">{b.remainingDays}</td>
                  <td className="px-4 py-3 text-center">{b.carriedForward}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
const EmployeeLeaveBalances = dynamic(() => import("@/app/hr-admin/leave-history/page"), { ssr: false });

  function ManagerApprovedRequests() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [leaveTypeFilter, setLeaveTypeFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/hr-admin/leave/approved`);
      const data = await res.json();
      setItems(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  const filteredItems = items.filter((item) => {
    if (leaveTypeFilter !== "ALL") {
      const matchesType = leaveTypeFilter === "UNPAID"
        ? item.leaveType === "UNPAID" || item.leaveType === "UNPAID_MEDICAL"
        : item.leaveType === leaveTypeFilter;
      if (!matchesType) return false;
    }

    const startsOnOrAfter = !startDate || new Date(item.startDate) >= new Date(startDate);
    const endsOnOrBefore = !endDate || new Date(item.endDate) <= new Date(endDate);
    return startsOnOrAfter && endsOnOrBefore;
  });

  return (
    <div>
      <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-[auto_1fr] items-end">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[auto_auto] xl:items-end">
          <div>
            <label htmlFor="leave-filter-type" className="block text-sm font-medium text-slate-700">Filter leave type</label>
              <select
              id="leave-filter-type"
              value={leaveTypeFilter}
              onChange={(e) => setLeaveTypeFilter(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
            >
              <option value="ALL">All leave types</option>
              <option value="UNPAID">Unpaid leave</option>
              <option value="ANNUAL">Annual leave</option>
              <option value="CASUAL">Casual leave</option>
              <option value="MEDICAL">Medical leave</option>
            </select>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label htmlFor="leave-start-date" className="block text-sm font-medium text-slate-700">Start Date</label>
              <input
                id="leave-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label htmlFor="leave-end-date" className="block text-sm font-medium text-slate-700">End Date</label>
              <input
                id="leave-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { setLeaveTypeFilter("ALL"); setStartDate(""); setEndDate(""); }}
            className="rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-slate-700 hover:border-slate-400"
          >
            Reset filters
          </button>
        </div>
      </div>
      {loading ? <div>Loading...</div> : (
        <div className="overflow-x-auto bg-white rounded border">
          <table className="min-w-full text-left text-sm text-foreground">
            <thead className="bg-secondary text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Leave Type</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3 text-center">Duration</th>
                <th className="px-4 py-3 text-center">Days</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Approved By</th>
                <th className="px-4 py-3">Submitted</th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">No manager-approved leave requests available.</td>
                </tr>
              ) : (
                filteredItems.map((it) => (
                  <tr key={it.id} className="border-t border-border last:border-b hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="font-medium">{it.user?.name}</div>
                      <div className="text-xs text-muted-foreground">{it.user?.email}</div>
                    </td>
                    <td className="px-4 py-3">{it.leaveType}</td>
                      <td className="px-4 py-3">{new Date(it.startDate).toISOString().slice(0,10)} — {new Date(it.endDate).toISOString().slice(0,10)}</td>
                      <td className="px-4 py-3 text-center">{
                        it.startDate && it.endDate
                          ? `${Math.max(0, differenceInCalendarDays(new Date(it.endDate), new Date(it.startDate)) + 1)} day${differenceInCalendarDays(new Date(it.endDate), new Date(it.startDate)) + 1 > 1 ? 's' : ''}`
                          : '—'
                      }</td>
                      <td className="px-4 py-3 text-center font-semibold">{it.totalDays}</td>
                    <td className="px-4 py-3 text-muted-foreground max-w-xs truncate">{it.reason ?? '—'}</td>
                    <td className="px-4 py-3">{it.approver?.name ?? 'Manager'}</td>
                    <td className="px-4 py-3">{it.createdAt ? new Date(it.createdAt).toISOString().slice(0,10) : '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function HrAdminLeavePage() {
  const tabs = ["Leave Form", "Manager Approved", "My Leave Balances", "Employee Leave History"];
  const [active, setActive] = useState(tabs[0]);
  const [excludedForHr, setExcludedForHr] = useState<string[]>(["EMERGENCY"]);

  useEffect(() => {
    let mounted = true;
    const loadRole = async () => {
      try {
        const res = await fetch('/api/leave/submit/recipients');
        if (!mounted) return;
        if (!res.ok) return;
        const payload = await res.json();
        const role = payload?.role ?? null;
        if (role === 'HR_ADMIN') setExcludedForHr(["EMERGENCY", "REPLACEMENT"]);
        else setExcludedForHr(["EMERGENCY"]);
      } catch (err) {
        if (!mounted) return;
        setExcludedForHr(["EMERGENCY"]);
      }
    };
    loadRole();
    return () => { mounted = false; };
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-semibold mb-4">HR — Leave</h1>
      <div className="mb-4 flex space-x-2">
        {tabs.map((t) => (
          <button key={t} onClick={() => setActive(t)} className={`px-3 py-2 rounded ${active===t? 'bg-primary text-white':'border'}`}>
            {t}
          </button>
        ))}
      </div>

      <div>
        {active === "Leave Form" && <ManagerLeaveForm endpoint="/api/leave/submit" successHref="/hr-admin/leave" excludedLeaveTypes={excludedForHr} />}
        {active === "Manager Approved" && <ManagerApprovedRequests />}
        {active === "My Leave Balances" && <MyLeaveBalances />}
        {active === "Employee Leave History" && <EmployeeLeaveBalances />}
      </div>
    </div>
  );
}
