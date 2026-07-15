"use client";

import React, { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { formatDate } from "@/lib/utils";
import { openPrintableTable } from "@/lib/print";

type SalaryEmployeeOption = {
  id: string;
  name?: string | null;
  employeeId?: string | null;
  role?: string | null;
};

export default function SalaryActions({
  previewOverride,
  employees = [],
  startDate,
  endDate,
  setStartDate,
  setEndDate,
  printTargetRef,
}: {
  previewOverride?: { count: number; totalAmount: number; samples: Array<any>; overrides?: Record<string, { incomeTax?: number; lateDeduction?: number; leaveDays?: number }> };
  employees?: SalaryEmployeeOption[];
  startDate: string;
  endDate: string;
  setStartDate: (s: string) => void;
  setEndDate: (s: string) => void;
  printTargetRef?: React.RefObject<HTMLDivElement>;
}) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState<{ count: number; totalAmount: number; samples: Array<any> } | null>(null);

  async function openPreview() {
    setMessage(null);
    setPreviewLoading(true);
    try {
      // If a client-side previewOverride is available and matches the current selection,
      // prefer it so the modal shows the same estimated total as the page.
      if (previewOverride && previewOverride.count === employees.length) {
        setPreview({ count: previewOverride.count, totalAmount: previewOverride.totalAmount, samples: previewOverride.samples });
        setPreviewOpen(true);
        setPreviewLoading(false);
        return;
      }
      const res = await fetch("/api/hr-admin/salary/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salaryPeriod: "Custom",
          salaryPeriodStart: startDate,
          salaryPeriodEnd: endDate,
          asOfDate: startDate,
          targetUserIds: employees.map((employee) => employee.id),
          overrides: previewOverride?.overrides ?? {},
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || JSON.stringify(data));
      setPreview({ count: data.count ?? 0, totalAmount: data.totalAmount ?? 0, samples: data.samples ?? [] });
      setPreviewOpen(true);
    } catch (err: any) {
      setMessage(String(err?.message || err));
    } finally {
      setPreviewLoading(false);
    }
  }

  async function handleSend() {
    setMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/hr-admin/salary/send-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salaryPeriod: "Custom",
          salaryPeriodStart: startDate,
          salaryPeriodEnd: endDate,
          asOfDate: startDate,
          overrides: previewOverride?.overrides ?? {},
          targetUserIds: employees.map((employee) => employee.id),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || JSON.stringify(data));
      setMessage(`Sent salary details to ${data.recipientCount ?? 0} recipient(s), including employees, managers, and Super Admins.`);
      setPreviewOpen(false);
    } catch (err: any) {
      setMessage(String(err?.message || err));
    } finally {
      setLoading(false);
    }
  }

  const handlePrint = () => {
    (async () => {
      try {
        let previewData: { samples: Array<any>; totalAmount?: number } | null = null;
        if (previewOverride && previewOverride.samples && previewOverride.samples.length) {
          // If previewOverride samples are lightweight (only id/name/computedSalary),
          // fetch a full server preview to get breakdown fields for printing.
          const lightweight = previewOverride.samples.some((s: any) => s.basicSalary == null && s.basic == null);
          if (lightweight) {
            const res = await fetch("/api/hr-admin/salary/preview", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ salaryPeriod: "Custom", salaryPeriodStart: startDate, salaryPeriodEnd: endDate, asOfDate: startDate, targetUserIds: previewOverride.samples.map((s: any) => s.id) }),
            });
            const data = await res.json();
            if (res.ok && data?.samples) {
              previewData = { samples: data.samples, totalAmount: data.totalAmount };
            } else {
              // fallback to provided override samples
              previewData = { samples: previewOverride.samples, totalAmount: previewOverride.totalAmount };
            }
          } else {
            previewData = { samples: previewOverride.samples, totalAmount: previewOverride.totalAmount };
          }
        } else {
          const res = await fetch("/api/hr-admin/salary/preview", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ salaryPeriod: "Custom", salaryPeriodStart: startDate, salaryPeriodEnd: endDate, asOfDate: startDate, targetUserIds: employees.map((e) => e.id) }),
          });
          const data = await res.json();
          if (res.ok && data?.samples) previewData = { samples: data.samples, totalAmount: data.totalAmount };
        }

        if (!previewData || !previewData.samples.length) {
          // fallback to printing the page if no preview data
          const target = printTargetRef?.current;
          if (!target) { window.print(); return; }
          openPrintableTable({ title: "Salary Details", subtitle: `Period: ${startDate} to ${endDate}`, tableHtml: target.outerHTML, logoUrl: '/sl.jpg', companyName: 'Skylark LMS' });
          return;
        }

        const headers = ["Name", "Employee ID", "Basic Salary", "SSB", "Late", "Leave Fine", "Task Overdue Deduction", "Attendance Bonus", "Annual Bonus", "Unleave Bonus", "Overtime Bonus", "Income Tax", "Total Salary"];

        // Try to fetch late-fund totals as a fallback for Late values when preview samples lack them
        let lateMap: Record<string, number> = {};
        try {
          const resLate = await fetch('/api/hr-admin/salary/late-fund', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              employeeIds: previewData.samples.map((s: any) => s.employeeId).filter(Boolean),
              userIds: previewData.samples.map((s: any) => s.id).filter(Boolean),
              startDate,
              endDate,
            }),
          });
          const jsonLate = await resLate.json();
          if (resLate.ok && jsonLate?.data) {
            // support totalsByUser or legacy map
            const totals = jsonLate.data.totalsByUser ?? jsonLate.data.map ?? jsonLate.data;
            if (totals && typeof totals === 'object') {
              for (const k of Object.keys(totals)) {
                lateMap[String(k)] = Number(totals[k] ?? 0);
              }
            }
          }
        } catch (e) {
          // ignore
        }

        const fmt = (v: any) => {
          const n = Number(v ?? 0);
          if (!Number.isFinite(n)) return "0";
          return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
        };

        let printedTotal = 0;
        const rows = previewData.samples.map((s: any) => {
          const hrOverrideForUser = previewOverride?.overrides ? (previewOverride.overrides as Record<string, { incomeTax?: number; lateDeduction?: number; leaveDays?: number }>)[s.id] ?? {} : {};
          const name = s.name ?? "";
          const empId = s.employeeId ?? "";
          const basic = Number(s.basicSalary ?? s.basic ?? 0);
          const ssb = Number(s.ssbDeduction ?? s.ssb ?? 0);
          const late = Number(hrOverrideForUser.lateDeduction ?? s.lateDeduction ?? s.late ?? lateMap?.[s.id] ?? lateMap?.[s.employeeId] ?? 0);
          const leaveFund = Number(s.leaveFundDeduction ?? 0);
          const overdueDeduction = Number(s.overdueDeduction ?? 0);
          const attendanceBonus = Number(s.attendanceBonus ?? 0);
          const annualBonus = Number(s.annualBonus ?? 0);
          const unleaveBonus = Number(s.unleaveBonus ?? 0);
          const overtimeBonus = Number(s.overtimeBonus ?? 0);
          const incomeTax = Number(hrOverrideForUser.incomeTax ?? s.incomeTax ?? 0);

          const computedRowTotal = Math.max(0, basic + attendanceBonus + annualBonus + unleaveBonus + overtimeBonus - ssb - late - leaveFund - overdueDeduction - incomeTax);
          printedTotal += computedRowTotal;

          return `<tr>
            <td>${String(name)}</td>
            <td>${String(empId)}</td>
            <td style="text-align:right">${fmt(basic)}</td>
            <td style="text-align:right">${fmt(ssb)}</td>
            <td style="text-align:right">${fmt(late)}</td>
            <td style="text-align:right">${fmt(leaveFund)}</td>
            <td style="text-align:right">${fmt(overdueDeduction)}</td>
            <td style="text-align:right">${fmt(attendanceBonus)}</td>
            <td style="text-align:right">${fmt(annualBonus)}</td>
            <td style="text-align:right">${fmt(unleaveBonus)}</td>
            <td style="text-align:right">${fmt(overtimeBonus)}</td>
            <td style="text-align:right">${fmt(incomeTax)}</td>
            <td style="text-align:right">${fmt(computedRowTotal)}</td>
          </tr>`;
        }).join('\n');

        const footer = `<tr>
          <th colspan="${headers.length - 1}" style="text-align:right">Estimated total payroll</th>
          <th style="text-align:right">${fmt(printedTotal)}</th>
        </tr>`;

        const tableHtml = `
          <table>
            <thead>
              <tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
            <tfoot>
              ${footer}
            </tfoot>
          </table>`;

        openPrintableTable({ title: "Salary Details", subtitle: `Period: ${startDate} to ${endDate}`, tableHtml, logoUrl: '/sl.jpg', companyName: 'Skylark LMS' });
      } catch (err) {
        // fallback
        const target = printTargetRef?.current;
        if (!target) { window.print(); return; }
        openPrintableTable({ title: "Salary Details", subtitle: `Period: ${startDate} to ${endDate}`, tableHtml: target.outerHTML, logoUrl: '/sl.jpg', companyName: 'Skylark LMS' });
      }
    })();
  };

  return (
    <div className="flex items-center gap-3">
      <button onClick={openPreview} disabled={previewLoading || loading} className="rounded bg-slate-900 text-white px-3 py-1 disabled:opacity-50">
        {previewLoading ? "Loading..." : "Preview & Send"}
      </button>
      <button onClick={handlePrint} type="button" className="rounded bg-slate-900 text-white px-3 py-1 hover:bg-slate-800 no-print">Print salary details</button>
      {message && <div className="text-sm text-slate-600">{message}</div>}

      <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} title="Salary Batch Preview" description="Review the computed batch before sending" size="md">
        <div className="space-y-4">
              <div className="space-y-3 rounded-3xl border border-slate-200 bg-slate-50 p-4">
            <div className="text-sm font-semibold text-slate-900">Current preview selection</div>
            <p className="text-sm text-slate-600">
              {employees.length === 0
                ? "No matching employees selected. Adjust the search or role filter to preview a batch."
                : employees.length === 1
                ? `Previewing salary batch for ${employees[0].name ?? employees[0].employeeId ?? employees[0].id}.`
                : `Previewing salary batch for ${employees.length} filtered employees.`}
            </p>
          </div>

          {preview ? (
            <>
              <p className="text-sm">Employees targeted: <strong>{preview.count}</strong></p>
              <p className="text-sm">Estimated total payroll: <strong>{preview.totalAmount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong></p>

              <div className="rounded border p-3 bg-slate-50">
                <p className="text-xs text-slate-600 mb-2">Sample of computed salaries</p>
                <div className="space-y-2">
                  {preview.samples.map((s, idx) => (
                    <div key={s.id || idx} className="flex justify-between text-sm">
                      <div>{s.name} {s.employeeId ? `(${s.employeeId})` : ""}</div>
                      <div className="font-semibold">{Number(s.computedSalary).toLocaleString(undefined, { maximumFractionDigits: 2 })}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setPreviewOpen(false)} className="rounded border px-3 py-1">Cancel</button>
                <button type="button" onClick={handleSend} disabled={loading} className="rounded bg-rose-600 text-white px-3 py-1 disabled:opacity-50">{loading ? "Sending..." : "Confirm & Send"}</button>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-500">Loading preview...</p>
          )}
        </div>
      </Dialog>
    </div>
  );
}
