"use client";

import { useEffect, useState } from "react";

export default function OverallLeaveHistoryPage() {
  const [items, setItems] = useState<any[]>([]);
  const [filters, setFilters] = useState({ employeeId: "", department: "", leaveType: "", status: "", startDate: "", endDate: "" });

  async function load() {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => { if (v) qs.set(k, v); });
    // Only show manager approved by default
    if (!qs.has("approvedByManager")) qs.set("approvedByManager", "true");
    const res = await fetch(`/api/leaves?${qs.toString()}`);
    const data = await res.json();
    setItems(data);
  }

  useEffect(() => { load(); }, []);

  return (
    <div>
      <h2 className="text-lg font-semibold mb-2">Overall Leave History</h2>
      <div className="mb-3 grid grid-cols-2 gap-2 max-w-2xl">
        <input placeholder="Employee ID" value={filters.employeeId} onChange={(e) => setFilters({ ...filters, employeeId: e.target.value })} className="p-2 border rounded" />
        <input placeholder="Department" value={filters.department} onChange={(e) => setFilters({ ...filters, department: e.target.value })} className="p-2 border rounded" />
        <input placeholder="Leave Type" value={filters.leaveType} onChange={(e) => setFilters({ ...filters, leaveType: e.target.value })} className="p-2 border rounded" />
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className="p-2 border rounded">
          <option value="">Any status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <input type="date" value={filters.startDate} onChange={(e) => setFilters({ ...filters, startDate: e.target.value })} className="p-2 border rounded" />
        <input type="date" value={filters.endDate} onChange={(e) => setFilters({ ...filters, endDate: e.target.value })} className="p-2 border rounded" />
      </div>
      <div className="mb-4">
        <button onClick={load} className="px-3 py-2 bg-primary text-white rounded">Search</button>
      </div>

      <div className="space-y-2">
        {items.map((it) => (
          <div key={it.id} className="p-3 border rounded">
            <div className="font-semibold">{it.name} <span className="text-xs text-muted-foreground">({it.employeeId})</span></div>
            <div className="text-sm">{it.department} • {it.leaveType} • {it.startDate} → {it.endDate} • {it.duration} days</div>
            <div className="text-sm">Status: {it.status} • ManagerApproved: {String(it.managerApproved)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
