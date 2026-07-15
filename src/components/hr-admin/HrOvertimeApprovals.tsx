"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface OvertimeRequest {
  id: string;
  user: { id: string; name: string; email: string };
  startDateTime: string;
  endDateTime: string;
  totalHours: number;
  projectTitle?: string | null;
  status: string;
  reason?: string | null;
  rejectionReason?: string | null;
}

export function HrOvertimeApprovals({
  initialRequests,
  canReview = true,
}: {
  initialRequests: OvertimeRequest[];
  canReview?: boolean;
}) {
  const [requests, setRequests] = useState(initialRequests);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalReason, setModalReason] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const openReject = (id: string) => {
    setSelectedId(id);
    setModalReason("");
    setModalError(null);
  };

  const closeModal = () => {
    setSelectedId(null);
    setModalReason("");
    setModalError(null);
  };

  const updateStatus = (id: string, status: string, rejectionReason?: string) => {
    setRequests((prev) => prev.map((req) => (req.id === id ? { ...req, status, rejectionReason: rejectionReason ?? req.rejectionReason } : req)));
  };

  const handleDecision = async (id: string, action: "APPROVE" | "REJECT") => {
    setProcessingId(id);
    setError(null);
    setModalError(null);

    if (action === "REJECT" && !modalReason.trim()) {
      setModalError("Rejection reason is required.");
      setProcessingId(null);
      return;
    }

    try {
      const res = await fetch("/api/hr-admin/overtime/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, reason: modalReason.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Failed to process request.");

      if (action === "APPROVE") {
        updateStatus(id, "APPROVED");
      } else {
        updateStatus(id, "REJECTED", modalReason.trim());
      }

      // Notify other parts of the UI that notifications and salary previews should refresh
      try {
        window.dispatchEvent(new Event('notification-updated'));
        const req = requests.find((r) => r.id === id);
        const userId = req?.user?.id ?? null;
        window.dispatchEvent(new CustomEvent('salary-preview-refresh', { detail: { userId } }));
      } catch (e) {
        // ignore in non-browser environments
      }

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
          <div />
          <div className="text-sm text-slate-500">{requests.filter((r) => r.status === "REQUESTED").length} pending</div>
        </div>
        {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
        <div className="space-y-4">
          {requests.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">No HR overtime requests are pending review.</div>
          ) : (
            <div className="space-y-4">
              {requests.map((request) => (
                <div key={request.id} className="rounded-3xl border border-slate-200 bg-slate-50 p-5">
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                      <p className="text-base font-semibold text-slate-900">{request.user.name}</p>
                      <p className="text-sm text-slate-500">{request.user.email}</p>
                    </div>
                    <div className="space-y-1 text-sm text-slate-600">
                      <p>{new Date(request.startDateTime).toLocaleString()} – {new Date(request.endDateTime).toLocaleString()}</p>
                      <p>{request.totalHours}h requested</p>
                      {request.projectTitle ? <p>Project: {request.projectTitle}</p> : null}
                    </div>
                    <div className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm">
                      {request.status}
                    </div>
                  </div>
                  {request.reason ? (
                    <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
                      <p className="font-semibold">Reason</p>
                      <p className="mt-2">{request.reason}</p>
                    </div>
                  ) : null}
                  {request.status === "REQUESTED" ? (
                    <div className="mt-4 flex flex-wrap gap-3">
                      <Button size="sm" disabled={!canReview || processingId === request.id} onClick={() => handleDecision(request.id, "APPROVE")}>Approve</Button>
                      <Button size="sm" variant="outline" disabled={!canReview || processingId === request.id} onClick={() => openReject(request.id)}>Reject</Button>
                      {!canReview ? (
                        <p className="mt-2 text-sm text-slate-500">Only HR HOD can review these requests.</p>
                      ) : null}
                    </div>
                  ) : request.rejectionReason ? (
                    <div className="mt-4 rounded-3xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                      <p className="font-semibold">Rejected reason</p>
                      <p className="mt-2">{request.rejectionReason}</p>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog open={Boolean(selectedId)} onClose={closeModal} title="Reject overtime request">
        <div className="rounded-3xl bg-white p-6 shadow-xl">
          <p className="mt-2 text-sm text-slate-500">Please provide the reason for rejecting this overtime request.</p>
          <div className="mt-4">
            <Textarea
              value={modalReason}
              onChange={(e) => setModalReason(e.target.value)}
              className="min-h-[140px] w-full rounded-3xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900"
              placeholder="Enter rejection reason"
            />
          </div>
          {modalError ? <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{modalError}</div> : null}
          <div className="mt-6 flex flex-wrap gap-3 justify-end">
            <Button variant="secondary" size="sm" onClick={closeModal}>Cancel</Button>
            <Button size="sm" disabled={processingId === selectedId} onClick={() => selectedId && handleDecision(selectedId, "REJECT")}>Reject request</Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
