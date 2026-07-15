"use client";

import React, { useMemo, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export default function ManagerOvertimeForm() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);

  const totalHours = useMemo(() => {
    if (!date || !startTime || !endTime) return 0;
    const start = new Date(`${date}T${startTime}`);
    const end = new Date(`${date}T${endTime}`);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return 0;
    return Math.round(((end.getTime() - start.getTime()) / 3600000) * 100) / 100;
  }, [date, startTime, endTime]);

  const workedHours = useMemo(() => totalHours, [totalHours]);

  const overtimeHours = useMemo(() => {
    return Math.max(0, Math.round((totalHours - 9) * 100) / 100);
  }, [totalHours]);

  async function submitForm(form: HTMLFormElement) {
    setSubmitting(true);
    setMessage(null);
    const fd = new FormData(form);
    fd.set("projectTitle", projectTitle.trim());
    fd.set("workedHours", String(workedHours));
    fd.set("overtimeHours", String(overtimeHours));

    try {
      const res = await fetch("/api/manager/overtime/request", { method: "POST", body: fd });
      const json = await res.json();
      if (json?.success) {
        setMessage("Overtime request submitted.");
        form.reset();
        // keep application date as today
        setStartTime("");
        setEndTime("");
        setReason("");
        setShowSuccessDialog(true);
      } else {
        setMessage(json?.error || "Submission failed");
      }
    } catch (err: any) {
      setMessage(err?.message || "Submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="p-6 max-w-2xl mx-auto bg-white shadow-lg rounded-2xl mt-6">
      <h2 className="text-2xl font-semibold mb-6">Create overtime request</h2>

      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); submitForm(e.currentTarget as HTMLFormElement); }}>
        {message && <p className="text-sm text-slate-600">{message}</p>}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium">Date</label>
            <input
              name="date"
              type="date"
              required
              value={date}
              readOnly
              className="mt-1 block w-full rounded-xl border px-3 py-3 bg-slate-50"
            />
          </div>
          <div>
            <label className="block text-sm font-medium">Start time</label>
            <input
              name="startTime"
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="mt-1 block w-full rounded-xl border px-3 py-3"
            />
          </div>
          <div>
            <label className="block text-sm font-medium">End time</label>
            <input
              name="endTime"
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="mt-1 block w-full rounded-xl border px-3 py-3"
            />
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-sm font-medium">Project title</label>
          <input
            name="projectTitle"
            type="text"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            className="mt-1 block w-full rounded-xl border px-3 py-3"
            placeholder="Enter project title (optional)"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-sm text-slate-500">Total hours</div>
            <div className="mt-2 text-2xl font-semibold text-slate-900">{totalHours.toFixed(2)}h</div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-sm text-slate-500">Worked hours</div>
            <div className="mt-2 text-2xl font-semibold text-slate-900">{workedHours.toFixed(2)}h</div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-sm text-slate-500">Overtime hours</div>
            <div className="mt-2 text-2xl font-semibold text-slate-900">{overtimeHours.toFixed(2)}h</div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium">Reason</label>
          <textarea
            name="reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1 block w-full rounded-xl border px-3 py-3"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:gap-3">
          <button type="submit" disabled={submitting} className="w-full sm:w-auto rounded-xl bg-indigo-600 px-4 py-2 text-white">
            Submit
          </button>
          <button type="reset" disabled={submitting} className="w-full sm:w-auto rounded-xl border px-4 py-2">
            Reset
          </button>
          <a href="/manager/overtime" className="w-full sm:w-auto rounded-xl border px-4 py-2 text-center">
            Cancel
          </a>
        </div>
      </form>

        <Dialog open={showSuccessDialog} onClose={() => setShowSuccessDialog(false)} title="Success">
          <div className="rounded-3xl bg-white p-4">
            <p className="text-sm text-slate-700">Overtime request submitted successfully.</p>
            <div className="mt-4 flex justify-end">
              <Button size="sm" onClick={() => setShowSuccessDialog(false)}>OK</Button>
            </div>
          </div>
        </Dialog>
    </div>
  );
}
