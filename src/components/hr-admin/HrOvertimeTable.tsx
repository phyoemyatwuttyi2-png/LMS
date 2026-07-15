"use client";

import { useRef, useState } from "react";
import { openPrintableTable } from "@/lib/print";

export default function HrOvertimeTable() {
  const [start, setStart] = useState<string>(new Date().toISOString().slice(0, 10));
  const [end, setEnd] = useState<string>(new Date().toISOString().slice(0, 10));
  const [schedules, setSchedules] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tableRef = useRef<HTMLTableElement | null>(null);

  const fetchSchedules = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/hr-admin/overtime/approved?start=${start}&end=${end}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Failed to fetch");
      setSchedules(json.schedules ?? []);
    } catch (err: any) {
      setError(err?.message ?? String(err));
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    if (!tableRef.current) return;
    openPrintableTable({
      title: "Approved Overtime",
      subtitle: `Period: ${start} to ${end}`,
      tableHtml: tableRef.current.outerHTML,
    });
  };

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Approved Overtime</h2>
          <p className="text-sm text-slate-500">Filter approved overtime between start and end dates.</p>
        </div>
        <div className="flex items-center gap-2">
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="rounded-md border px-3 py-2" />
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="rounded-md border px-3 py-2" />
          <button className="rounded-md bg-slate-800 px-3 py-2 text-white" onClick={fetchSchedules} disabled={loading}>Show</button>
          <button type="button" className="rounded-md bg-slate-800 px-3 py-2 text-white hover:bg-slate-900" onClick={handlePrint}>Print</button>
        </div>
      </div>

      {error ? <div className="mb-4 text-sm text-rose-600">{error}</div> : null}

      <div className="overflow-x-auto">
        <table ref={tableRef} className="w-full table-auto text-sm">
          <thead>
            <tr className="text-left text-slate-600">
              <th className="px-2 py-2">Employee</th>
              <th className="px-2 py-2">Start</th>
              <th className="px-2 py-2">End</th>
              <th className="px-2 py-2">Total Hrs</th>
              <th className="px-2 py-2">Weekday OT</th>
              <th className="px-2 py-2">Sat OT</th>
              <th className="px-2 py-2">Sun OT</th>
              <th className="px-2 py-2">Holiday OT</th>
              <th className="px-2 py-2">Project</th>
            </tr>
          </thead>
          <tbody>
            {schedules.length === 0 ? (
              <tr><td colSpan={9} className="px-2 py-4 text-slate-500">No schedules to show.</td></tr>
            ) : (
              schedules.map((s) => (
                <tr key={s.id} className="border-t">
                  <td className="px-2 py-3">{s.user?.name}</td>
                  <td className="px-2 py-3">{new Date(s.startDateTime).toLocaleString()}</td>
                  <td className="px-2 py-3">{new Date(s.endDateTime).toLocaleString()}</td>
                  <td className="px-2 py-3">{Number(s.totalHours ?? 0)}</td>
                  <td className="px-2 py-3">{Number(s.approvedWeekdayOtHours ?? 0)}</td>
                  <td className="px-2 py-3">{Number(s.approvedSaturdayOtHours ?? 0)}</td>
                  <td className="px-2 py-3">{Number(s.approvedSundayOtHours ?? 0)}</td>
                  <td className="px-2 py-3">{Number(s.approvedHolidayOtHours ?? 0)}</td>
                  <td className="px-2 py-3">{s.projectTitle ?? ''}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
