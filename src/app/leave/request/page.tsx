"use client";

import { useState } from "react";

export default function LeaveRequestPage() {
  const [form, setForm] = useState({ employeeId: "", name: "", department: "", leaveType: "", startDate: "", endDate: "", duration: "" });
  const [status, setStatus] = useState<string | null>(null);

  async function submit(e: any) {
    e.preventDefault();
    setStatus("saving");
    const res = await fetch("/api/leaves", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    if (res.ok) {
      setStatus("submitted");
      setForm({ employeeId: "", name: "", department: "", leaveType: "", startDate: "", endDate: "", duration: "" });
    } else setStatus("error");
  }

  return (
    <div>
      <h2 className="text-lg font-semibold mb-2">Leave Request</h2>
      <form onSubmit={submit} className="space-y-2 max-w-md">
        <input value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} placeholder="Employee ID" className="w-full p-2 border rounded" />
        <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" className="w-full p-2 border rounded" />
        <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Department" className="w-full p-2 border rounded" />
        <input value={form.leaveType} onChange={(e) => setForm({ ...form, leaveType: e.target.value })} placeholder="Leave Type" className="w-full p-2 border rounded" />
        <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="w-full p-2 border rounded" />
        <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="w-full p-2 border rounded" />
        <input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="Duration (days)" className="w-full p-2 border rounded" />
        <div>
          <button type="submit" className="px-3 py-2 bg-primary text-white rounded">Submit Leave</button>
        </div>
      </form>
      {status === "submitted" && <div className="mt-2 text-green-600">Leave request submitted.</div>}
      {status === "error" && <div className="mt-2 text-red-600">Error submitting.</div>}
    </div>
  );
}
