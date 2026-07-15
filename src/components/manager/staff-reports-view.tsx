"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { formatDate, formatDateTime } from "@/lib/utils";
import { Eye, Send, CheckCircle2 } from "lucide-react";

export type StaffReportItem = {
  id: string;
  title: string;
  description: string | null;
  reportType: string;
  status: string;
  createdAt: string;
  authorName: string;
  reportingPeriodLabel: string | null;
  workCompleted: string | null;
  tasksAccomplished: string | null;
  ongoingTasks: string | null;
  challenges: string | null;
  solutionsImplemented: string | null;
  upcomingPlans: string | null;
  progressPercentage: number | null;
  filePath: string | null;
};

const statusClasses: Record<string, string> = {
  SUBMITTED: "bg-slate-100 text-slate-900",
  SENT_TO_HR: "bg-emerald-100 text-emerald-700",
};

const reportTypeClasses: Record<string, string> = {
  DAILY: "bg-slate-100 text-slate-900",
  WEEKLY: "bg-slate-100 text-slate-900",
  MONTHLY: "bg-slate-100 text-slate-900",
  GENERAL: "bg-primary/10 text-primary",
};

function statusLabel(status: string) {
  if (status === "SUBMITTED") return "Pending";
  if (status === "SENT_TO_HR") return "Sent to Super Admin";
  return status.replace(/_/g, " ");
}

function reportTypeLabel(type: string) {
  if (type === "DAILY") return "Daily";
  if (type === "WEEKLY") return "Weekly";
  if (type === "MONTHLY") return "Monthly";
  return type.charAt(0).toUpperCase() + type.slice(1).toLowerCase();
}

export function StaffReportsView({ reports }: { reports: StaffReportItem[] }) {
  const [items, setItems] = useState(reports);
  const [search, setSearch] = useState("");
  const [reportType, setReportType] = useState("ALL");
  const [selectedReport, setSelectedReport] = useState<StaffReportItem | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const filteredReports = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((report) => {
      const matchesQuery =
        !term ||
        report.title.toLowerCase().includes(term) ||
        report.authorName.toLowerCase().includes(term) ||
        report.reportType.toLowerCase().includes(term);
      const matchesType = reportType === "ALL" || report.reportType === reportType;
      return matchesQuery && matchesType;
    });
  }, [items, reportType, search]);

  const sendToHR = async (reportId: string) => {
    setLoadingId(reportId);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/manager/staff-reports/forward-to-hr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setErrorMessage(payload?.error || "Unable to forward report.");
        return;
      }
      setItems((current) =>
        current.map((report) =>
          report.id === reportId ? { ...report, status: "SENT_TO_HR" } : report
        )
      );
      if (selectedReport?.id === reportId) {
        setSelectedReport({ ...selectedReport, status: "SENT_TO_HR" });
      }
    } catch {
      setErrorMessage("Unable to forward report.");
    } finally {
      setLoadingId(null);
    }
  };

  const detailSections = selectedReport
    ? [
        { label: "Summary", value: selectedReport.description },
        { label: "Current task progress", value: selectedReport.progressPercentage !== null ? `${selectedReport.progressPercentage}%` : null },
        { label: "Work completed", value: selectedReport.workCompleted },
        { label: "Tasks accomplished", value: selectedReport.tasksAccomplished },
        { label: "Ongoing tasks", value: selectedReport.ongoingTasks },
        { label: "Challenges", value: selectedReport.challenges },
        { label: "Solutions implemented", value: selectedReport.solutionsImplemented },
        { label: "Upcoming plans", value: selectedReport.upcomingPlans },
      ].filter((section) => section.value && section.value.trim())
    : [];

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0">
            <p className="text-base font-semibold text-slate-950">Staff Reports</p>
            <p className="mt-1 max-w-2xl text-sm text-slate-500">
              Filter your team’s Daily, Weekly, and Monthly reports, then forward only the ones Super Admin needs.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-[minmax(0,240px)_160px] xl:w-[560px]">
            <Input
              aria-label="Search reports"
              placeholder="Search staff, title, or type"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <Select value={reportType} onChange={(event) => setReportType(event.target.value)}>
              <option value="ALL">All reports</option>
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </Select>
          </div>
        </div>
      </div>

      {errorMessage ? (
        <div className="rounded-3xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </div>
      ) : null}

      {filteredReports.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-600">
          No matching reports found. Try another search or select a different report type.
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {filteredReports.map((report) => (
            <article
              key={report.id}
              className="group rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className={`inline-flex rounded-full px-3 py-1 ${reportTypeClasses[report.reportType] ?? reportTypeClasses.GENERAL}`}>
                      {reportTypeLabel(report.reportType)}
                    </span>
                    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] ${statusClasses[report.status] ?? "bg-slate-100 text-slate-900"}`}>
                      {statusLabel(report.status)}
                    </span>
                  </div>
                  <p className="mt-4 truncate text-lg font-semibold text-slate-950">{report.title}</p>
                  <p className="mt-3 text-sm text-slate-500">{report.authorName}</p>
                  <p className="mt-1 text-sm text-slate-400">{formatDate(report.createdAt)}</p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedReport(report)}
                  >
                    <Eye className="h-4 w-4" />
                    View
                  </Button>
                    {report.status === "SUBMITTED" ? (
                      <Button
                        variant="default"
                        size="sm"
                        disabled={loadingId === report.id}
                        onClick={() => sendToHR(report.id)}
                      >
                        <Send className="h-4 w-4" />
                        Send to Super Admin
                      </Button>
                    ) : (
                      <Button variant="success" size="sm" disabled>
                        <CheckCircle2 className="h-4 w-4" />
                        Sent to Super Admin
                      </Button>
                    )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title={selectedReport ? selectedReport.title : "Report details"}
        description={selectedReport ? `${selectedReport.authorName} • ${reportTypeLabel(selectedReport.reportType)} report` : undefined}
      >
        {selectedReport ? (
          <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-slate-500">Submitted</p>
                <p className="text-base font-semibold text-slate-950">{formatDateTime(selectedReport.createdAt)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] text-slate-900">
                  {reportTypeLabel(selectedReport.reportType)}
                </span>
                <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.25em] text-emerald-700">
                  {statusLabel(selectedReport.status)}
                </span>
              </div>
            </div>

            {detailSections.length > 0 ? (
              <div className="space-y-5">
                {detailSections.map((section) => (
                  <div key={section.label}>
                    <p className="text-sm font-semibold text-slate-800">{section.label}</p>
                    <p className="mt-2 whitespace-pre-line rounded-3xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm leading-6 text-slate-700">
                      {section.value}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-600">
                No additional report text is available for this submission.
              </div>
            )}

            {selectedReport.filePath ? (
              <div className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">Attachment</p>
                <a href={selectedReport.filePath} target="_blank" rel="noreferrer" className="text-sm text-primary underline">
                  Open report attachment
                </a>
              </div>
            ) : null}

            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              {selectedReport.status === "SUBMITTED" ? (
                <Button
                  variant="default"
                  size="sm"
                  disabled={loadingId === selectedReport.id}
                  onClick={() => sendToHR(selectedReport.id)}
                >
                  <Send className="h-4 w-4" />
                  Send to Super Admin
                </Button>
              ) : (
                <Button variant="success" size="sm" disabled>
                  <CheckCircle2 className="h-4 w-4" />
                  Sent to Super Admin
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setSelectedReport(null)}>
                Close
              </Button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
