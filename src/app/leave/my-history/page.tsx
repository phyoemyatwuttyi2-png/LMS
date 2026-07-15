"use client";

import { useEffect, useState } from "react";

export default function MyLeaveHistoryPage() {
  const [items, setItems] = useState<any[]>([]);
  const [employeeId, setEmployeeId] = useState("");

  async function load() {
    const q = employeeId ? `?employeeId=${encodeURIComponent(employeeId)}` : "";
    const res = await fetch(`/api/leaves${q}`);
    const data = await res.json();
    setItems(data);
  }

  useEffect(() => { load(); }, []);

  return (
    <div>
      <h2 className="text-lg font-semibold mb-2">My Leave History</h2>
      <div className="mb-2">
        <input placeholder="Employee ID (filter)" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="p-2 border rounded mr-2" />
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
