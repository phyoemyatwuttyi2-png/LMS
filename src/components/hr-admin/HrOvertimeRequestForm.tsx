"use client";

import React, { useMemo, useState } from "react";

interface HrOvertimeRequestFormProps {
  targetApproverLabel: string;
}

export function HrOvertimeRequestForm({ targetApproverLabel }: HrOvertimeRequestFormProps) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const totalHours = useMemo(() => {
    if (!date || !startTime || !endTime) return 0;
    const start = new Date(`${date}T${startTime}`);
    const end = new Date(`${date}T${endTime}`);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) return 0;
    return Math.round(((end.getTime() - start.getTime()) / 3600000) * 100) / 100;
  }, [date, startTime, endTime]);

  const overtimeHours = useMemo(() => Math.max(0, Math.round((totalHours - 9) * 100) / 100), [totalHours]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage(null);

    try {
      const formData = new FormData(event.currentTarget);
      formData.set("projectTitle", projectTitle.trim());
      formData.set("reason", reason);
      formData.set("overtimeHours", String(overtimeHours));
      formData.set("totalHours", String(totalHours));

      const response = await fetch("/api/hr-admin/overtime/request", {
        method: "POST",
        body: formData,
      });

      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.error || "Submission failed");
      setMessage("Overtime request submitted successfully.");
      setStartTime("");
      setEndTime("");
      setProjectTitle("");
      setReason("");
    } catch (error: any) {
      setMessage(error?.message || "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <label className="space-y-2">
            <span className="text-sm font-medium text-slate-700">Date</span>
            <input
              name="date"
              type="date"
              required
              value={date}
              readOnly
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none"
            />
          </label>
          <label className="space-y-2">
            <span className="text-sm font-medium text-slate-700">Start time</span>
            <input
              name="startTime"
              type="time"
              required
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            />
          </label>
          <label className="space-y-2">
            <span className="text-sm font-medium text-slate-700">End time</span>
            <input
              name="endTime"
              type="time"
              required
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            />
          </label>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Project title</label>
          <input
            name="projectTitle"
            type="text"
            value={projectTitle}
            onChange={(event) => setProjectTitle(event.target.value)}
            className="mt-2 w-full rounded-3xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            placeholder="Enter project title (optional)"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">Reason</label>
          <textarea
            name="reason"
            rows={4}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="mt-2 w-full rounded-3xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            placeholder="Explain why overtime is needed (optional)."
          />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Total hours</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{totalHours.toFixed(2)}h</p>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Overtime hours</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{overtimeHours.toFixed(2)}h</p>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm text-slate-500">Approval target</p>
            <p className="mt-2 text-2xl font-semibold text-slate-900">{targetApproverLabel}</p>
          </div>
        </div>

        {targetApproverLabel !== "Super Admin" ? (
          <div className="rounded-3xl border border-slate-200 bg-slate-100 p-4 text-sm text-slate-600">
            Requests submitted from this page are routed to {targetApproverLabel} for approval.
          </div>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex justify-center rounded-3xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? "Submitting…" : "Submit Overtime Request"}
          </button>
          {message ? <p className="text-sm text-slate-700">{message}</p> : null}
        </div>
      </form>
    </div>
  );
}
