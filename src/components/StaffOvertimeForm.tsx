"use client";

import React, { useState } from "react";
import { useFeedback } from "@/components/ui/feedback-context";

export function StaffOvertimeForm() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean | null>(null);
  const feedback = useFeedback();

  const calcWorkedHours = () => {
    if (!date || !startTime || !endTime) return 0;
    const s = new Date(`${date}T${startTime}`);
    const e = new Date(`${date}T${endTime}`);
    if (isNaN(s.getTime()) || isNaN(e.getTime()) || e <= s) return 0;
    const hours = Math.round(((e.getTime() - s.getTime()) / 3600000) * 100) / 100;
    return hours;
  };

  const calcOvertimeHours = () => {
    const worked = calcWorkedHours();
    // Standard office day is 8:30 AM - 5:30 PM = 9 hours
    const ot = Math.max(0, Math.round((worked - 9) * 100) / 100);
    return ot;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append("date", date);
      fd.append("startTime", startTime);
      fd.append("endTime", endTime);
      fd.append("projectTitle", projectTitle.trim());
      fd.append("reason", reason);
      fd.append("workedHours", String(calcWorkedHours()));
      fd.append("overtimeHours", String(calcOvertimeHours()));

      const res = await fetch("/api/overtime/request", { method: "POST", body: fd });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || "Failed to submit");
      setSuccess(true);
      setMessage("Overtime request submitted successfully.");
      // Reset form (leave date as today's application date)
      setStartTime(""); setEndTime(""); setReason("");
      // show global success dialog
      feedback.showSuccess("Submitted Successfully", "Overtime request submitted successfully.", {
        onClose: () => window.location.reload(),
        autoClose: false,
      });
    } catch (err: any) {
      setSuccess(false);
      setMessage(err?.message || "Submission failed");
      feedback.showError("Submission failed", err?.message || "Submission failed", { autoClose: false });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-3xl border border-slate-200 p-6 shadow-sm">
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input name="date" type="date" required value={date} readOnly className="form-control bg-slate-50" />
          <input name="startTime" type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} className="form-control" />
          <input name="endTime" type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} className="form-control" />
        </div>

        <div>
          <label className="flex flex-col gap-2">
            <span className="font-medium">Project title (optional)</span>
            <input name="projectTitle" type="text" value={projectTitle} onChange={(e) => setProjectTitle(e.target.value)} className="form-control" placeholder="Enter project title" />
          </label>
        </div>

        <div>
          <label className="flex flex-col gap-2">
            <span className="font-medium">Reason for Overtime (optional)</span>
            <textarea name="reason" value={reason} onChange={(e) => setReason(e.target.value)} className="form-control" rows={2} />
          </label>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-sm text-slate-500">Total hours</div>
            <div className="mt-2 text-lg font-semibold text-slate-900">{calcWorkedHours()}h</div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-sm text-slate-500">Worked hours</div>
            <div className="mt-2 text-lg font-semibold text-slate-900">{calcWorkedHours()}h</div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-sm text-slate-500">Overtime hours</div>
            <div className="mt-2 text-lg font-semibold text-slate-900">{calcOvertimeHours()}h</div>
          </div>
        </div>

        <div className="text-sm text-slate-500">Standard office hours: 8:30 AM – 5:30 PM (9 hour day).</div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <button type="submit" disabled={submitting} className="bg-indigo-600 text-white px-4 py-2 rounded">
            {submitting ? "Submitting…" : "Submit Overtime Request"}
          </button>
              {message && (
                <div className={success ? "rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700" : "rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"}>
                  {message}
                </div>
              )}
        </div>
      </form>
      {/* Global feedback handles success/error dialogs */}
    </div>
  );
}
