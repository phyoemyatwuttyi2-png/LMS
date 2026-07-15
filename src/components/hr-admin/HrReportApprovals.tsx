"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

interface HrReportRequest {
  id: string;
  title: string;
  reportType: string;
  reportingPeriodLabel?: string | null;
  departmentName?: string | null;
  teamName?: string | null;
  createdAt: string;
  status: string;
  filePath: string;
  user: { name: string; email: string; employeeId: string; department?: string | null };
}

export function HrReportApprovals({ initialRequests }: { initialRequests: HrReportRequest[] }) {
  const [requests, setRequests] = useState(initialRequests);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openReject = (id: string) => {
    setSelectedId(id);
    setReason("");
    setModalError(null);
  };

  const closeModal = () => {
    setSelectedId(null);
    setReason("");
    setModalError(null);
  };

  const updateStatus = (id: string, status: string) => {
    setRequests((current) => current.map((item) => (item.id === id ? { ...item, status } : item)));
  };

  const handleDecision = async (id: string, action: "APPROVE" | "REJECT") => {
    if (action === "REJECT" && !reason.trim()) {
      setModalError("Rejection reason is required.");
      return;
    }

    setProcessingId(id);
    setError(null);
    setModalError(null);

    try {
      const res = await fetch("/api/hr-admin/reports/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId: id, action, reason: reason.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Failed to process request.");

      updateStatus(id, action === "APPROVE" ? "APPROVED" : "REJECTED");
      closeModal();
    } catch (err: any) {
      const message = err?.message || String(err);
      if (action === "REJECT") {
        setModalError(message);
      } else {
        setError(message);
      }
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-900/5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">HR Report Approvals</h2>
            <p className="text-sm text-slate-500">Review reports submitted by HR admins before they are finalized.</p>
          </div>
          <p className="text-sm text-slate-500">{requests.filter((r) => r.status === "SUBMITTED").length} pending</p>
        </div>
        {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

        {requests.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">No HR reports are awaiting review.</div>
        ) : (
          <div className="space-y-4">
            {requests.map((request) => (
              <div key={request.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="text-base font-semibold text-slate-900">{request.title}</p>
                    <p className="text-sm text-slate-500">{request.reportType} report • {request.user.name}</p>
                  </div>
                  <div className="text-sm text-slate-500">Submitted {new Date(request.createdAt).toLocaleDateString()}</div>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-3xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
                    <p className="font-medium">Department</p>
                    <p className="mt-2 text-slate-500">{request.departmentName || "—"}</p>
                  </div>
                  <div className="rounded-3xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
                    <p className="font-medium">Period</p>
                    <p className="mt-2 text-slate-500">{request.reportingPeriodLabel || "—"}</p>
                  </div>
                  <div className="rounded-3xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
                    <p className="font-medium">Status</p>
                    <p className="mt-2 text-slate-500">{request.status}</p>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <a href={request.filePath} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary hover:text-primary/80">View attached file</a>
                  {request.status === "SUBMITTED" ? (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={processingId === request.id} onClick={() => handleDecision(request.id, "APPROVE")}>
                        Approve
                      </Button>
                      <Button size="sm" variant="outline" disabled={processingId === request.id} onClick={() => openReject(request.id)}>
                        Reject
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={Boolean(selectedId)} onClose={closeModal} title="Reject report">
        <div className="rounded-3xl bg-white p-6 shadow-xl">
          <p className="mt-2 text-sm text-slate-500">Provide a reason for rejecting this report.</p>
          <div className="mt-4">
            <Textarea value={reason} onChange={(event) => setReason(event.target.value)} className="min-h-[140px] w-full rounded-3xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900" placeholder="Enter rejection reason" />
          </div>
          {modalError ? <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{modalError}</div> : null}
          <div className="mt-6 flex flex-wrap gap-3 justify-end">
            <Button variant="secondary" size="sm" onClick={closeModal}>Cancel</Button>
            <Button size="sm" disabled={processingId === selectedId} onClick={() => selectedId && handleDecision(selectedId, "REJECT")}>
              Reject report
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
