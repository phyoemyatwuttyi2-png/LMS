"use client";

import { useState, Fragment } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { formatDate } from "@/lib/utils";

type LeaveRequestItem = {
  id: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason?: string | null;
  status: string;
  medicalDocument?: string | null;
  managerNotes?: string | null;
  user: { name: string; email: string };
  reviewedAt?: string | null;
  createdAt?: string | null;
};

function statusLabel(status: string) {
  if (status === "APPROVED") return "APPROVED";
  if (status === "REJECTED") return "REJECTED";
  if (status === "PENDING") return "PENDING";
  return String(status).toUpperCase();
}

function statusTitle(status: string) {
  if (status === "APPROVED") return "Approved";
  if (status === "REJECTED") return "Rejected";
  if (status === "PENDING") return "Pending";
  const s = String(status).toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function LeaveRequestActions({ initialRequests }: { initialRequests: LeaveRequestItem[] }) {
  // ensure initial sorting newest-first if createdAt present
  const sortedInitial = [...initialRequests].sort((a, b) => {
    const A = a.createdAt ? Date.parse(a.createdAt) : 0;
    const B = b.createdAt ? Date.parse(b.createdAt) : 0;
    return B - A;
  });
  const [requests, setRequests] = useState(sortedInitial);
  const isNotificationOnly = (request: LeaveRequestItem) => /unrequested:true/i.test(request.managerNotes || "");
  const [processing, setProcessing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequestItem | null>(null);
  const [openAction, setOpenAction] = useState<{ id: string; type: "REJECT" | "REQUEST_INFO" | "APPROVE" } | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>("Insufficient leave balance");
  const [customReason, setCustomReason] = useState<string>("");
  const [remarks, setRemarks] = useState<string>("");

  async function sendDecision(requestId: string, action: "APPROVE" | "REJECT" | "REQUEST_INFO", reason?: string, remarksArg?: string) {
    setError(null);
    setModalError(null);
    setProcessing(requestId);
    const prev = requests;
    const optimisticStatus = action === "APPROVE" ? "APPROVED" : action === "REJECT" ? "REJECTED" : "PENDING";
    setRequests((p) => p.map((r) => (r.id === requestId ? { ...r, status: optimisticStatus } : r)));

    try {
      const response = await fetch("/api/leave/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action, reason, remarks: remarksArg }),
      });

      const responseText = await response.text();
      let result: any = {};
      try {
        result = responseText ? JSON.parse(responseText) : {};
      } catch {
        result = { error: responseText || `HTTP ${response.status}` };
      }

      if (!response.ok) {
        const message = result?.error || `Unable to update request. (${response.status})`;
        setError(message);
        setModalError(message);
        setRequests(prev);
        setProcessing(null);
        return;
      }

      setRequests((p) => p.map((request) => (request.id === requestId ? { ...request, status: result.status } : request)));
      setProcessing(null);
      setOpenAction(null);
      setSelectedRequest(null);
      setRejectionReason("Insufficient leave balance");
      setCustomReason("");
      setRemarks("");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to update request.";
      setError(message);
      setModalError(message);
      setRequests(prev);
      setProcessing(null);
    }
  }

  // Poll the manager list endpoint to keep newest requests on top.
  useState(() => {
    let mounted = true;
    const fetchLatest = async () => {
      try {
        const res = await fetch('/api/manager/leave/list');
        if (!res.ok) return;
        const payload = await res.json();
        if (!mounted || !payload?.requests) return;
        const remote: LeaveRequestItem[] = payload.requests;
        // merge/update while preserving any local optimistic statuses
        setRequests((current) => {
          // build map of current statuses to preserve during updates
          const statusById = new Map(current.map((c) => [c.id, c.status]));
          // index remote by id for merging
          const remoteById = new Map(remote.map((r) => [r.id, r]));
          // union ids from remote and current to avoid losing items that remote doesn't return
          const allIds = Array.from(new Set([...remote.map((r) => r.id), ...current.map((c) => c.id)]));
          // build merged list using remote data when available, else fallback to current
          const merged = allIds.map((id) => {
            const fromRemote = remoteById.get(id);
            if (fromRemote) return { ...fromRemote, status: statusById.get(id) ?? fromRemote.status };
            const fromCurrent = current.find((c) => c.id === id)!;
            return fromCurrent;
          });
          // sort merged newest-first by createdAt
          return merged.sort((a, b) => {
            const A = a.createdAt ? Date.parse(a.createdAt) : 0;
            const B = b.createdAt ? Date.parse(b.createdAt) : 0;
            return B - A;
          });
        });
      } catch {
        // ignore transient fetch errors
      }
    };

    // initial fetch
    fetchLatest();
    const id = setInterval(fetchLatest, 8000);
    return () => { mounted = false; clearInterval(id); };
  });

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
      )}
      <div className="overflow-hidden rounded-3xl border border-slate-200/10 bg-white shadow-sm shadow-slate-900/5">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm text-slate-700">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Period</th>
                <th className="px-4 py-3">Days</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((request) => (
                <Fragment key={request.id}>
                  <tr className="border-t border-slate-200/80 last:border-b">
                    <td className="px-4 py-4">
                      <p className="font-medium text-slate-900">{request.user.name}</p>
                      <p className="text-xs text-slate-500">{request.user.email}</p>
                    </td>
                    <td className="px-4 py-4">{request.leaveType}</td>
                    <td className="px-4 py-4">{formatDate(request.startDate)} — {formatDate(request.endDate)}</td>
                    <td className="px-4 py-4">{request.totalDays}</td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={request.status === "PENDING" ? "rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase text-amber-800" : request.status === "APPROVED" ? "rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold uppercase text-emerald-800" : "rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold uppercase text-rose-800"}>
                          {statusLabel(request.status)}
                        </span>
                        {isNotificationOnly(request) && (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase text-slate-700">
                            Notification only
                          </span>
                        )}
                      </div>
                      {request.reviewedAt && (
                        <div className="mt-1 text-xs text-slate-500">Decided: {new Date(request.reviewedAt).toLocaleString()}</div>
                      )}
                    </td>
                    <td className="px-4 py-4 flex items-center gap-2 whitespace-nowrap">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setSelectedRequest(request);
                          setOpenAction(null);
                        }}
                      >
                        View details
                      </Button>
                      {!isNotificationOnly(request) && (
                        <>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={request.status !== "PENDING" || processing === request.id}
                            onClick={() => {
                              setSelectedRequest(request);
                              setOpenAction({ id: request.id, type: "APPROVE" });
                            }}
                          >
                            Approve
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={request.status !== "PENDING" || processing === request.id}
                            onClick={() => {
                              setSelectedRequest(request);
                              setOpenAction({ id: request.id, type: "REJECT" });
                            }}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog
        open={!!selectedRequest}
        onClose={() => {
          setSelectedRequest(null);
          setOpenAction(null);
          setModalError(null);
        }}
        title={selectedRequest ? `${selectedRequest.user.name} — ${selectedRequest.leaveType}` : "Request details"}
        description={selectedRequest ? `${formatDate(selectedRequest.startDate)} — ${formatDate(selectedRequest.endDate)}` : undefined}
        size="lg"
      >
        {selectedRequest && (
          <div className="space-y-5">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-3xl border border-slate-200 bg-white p-4">
                <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Employee</p>
                <p className="mt-2 text-lg font-semibold text-slate-900">{selectedRequest.user.name}</p>
                <p className="mt-1 text-sm text-slate-600">{selectedRequest.user.email}</p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white p-4">
                <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Leave details</p>
                <p className="mt-2 text-lg font-semibold text-slate-900">{selectedRequest.leaveType}</p>
                <p className="mt-1 text-sm text-slate-600">{formatDate(selectedRequest.startDate)} — {formatDate(selectedRequest.endDate)}</p>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white p-4">
                <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Duration</p>
                <p className="mt-2 text-3xl font-semibold text-slate-900">{selectedRequest.totalDays}</p>
                <p className="mt-1 text-sm text-slate-600">day(s)</p>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Leave reason</p>
                  <p className="mt-3 text-sm leading-7 text-slate-700">
                    {selectedRequest.reason || "No leave reason provided."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={selectedRequest.status === "PENDING" ? "rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase text-amber-800" : selectedRequest.status === "APPROVED" ? "rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold uppercase text-emerald-800" : "rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold uppercase text-rose-800"}>
                    {statusTitle(selectedRequest.status)}
                  </span>
                  {isNotificationOnly(selectedRequest) && (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase text-slate-700">
                      Notification only
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs uppercase tracking-[0.35em] text-slate-500">Supporting files</p>
                <p className="text-xs text-slate-500">Preview or download</p>
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                {selectedRequest.medicalDocument ? (
                  (() => {
                    try {
                      const files = JSON.parse(selectedRequest.medicalDocument as string) as string[];
                      return files.map((file) => (
                        <a
                          key={file}
                          href={file}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100"
                        >
                          {file.split("/").pop()}
                        </a>
                      ));
                    } catch {
                      return (
                        <span className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-600">
                          Unable to parse attachment links
                        </span>
                      );
                    }
                  })()
                ) : (
                  <span className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-600">
                    No attached files
                  </span>
                )}
              </div>
            </div>

            {openAction && selectedRequest && openAction.id === selectedRequest.id && (
              <div className="rounded-3xl border border-slate-200 bg-white p-5">
                {modalError && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 mb-4">
                    {modalError}
                  </div>
                )}
                {openAction.type === "REJECT" && (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium">Rejection reason</label>
                      <select
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
                      >
                        <option>Insufficient leave balance</option>
                        <option>Department workload issue</option>
                        <option>Missing supporting documents</option>
                        <option>Policy restriction</option>
                        <option>Other</option>
                      </select>
                    </div>
                    {rejectionReason === "Other" && (
                      <div>
                        <label className="block text-sm font-medium">Custom reason</label>
                        <input
                          value={customReason}
                          onChange={(e) => setCustomReason(e.target.value)}
                          className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
                          placeholder="Enter a custom rejection reason"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium">Manager remarks</label>
                  <textarea
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    rows={3}
                    className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
                    placeholder="Optional notes for the employee"
                  />
                </div>

                <div className="mt-4 flex flex-wrap gap-3 justify-end">
                  <Button type="button" variant="outline" onClick={() => {
                    setOpenAction(null);
                    setModalError(null);
                  }}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      if (!selectedRequest) return;
                      const reasonPayload = openAction && openAction.type === "REJECT"
                        ? rejectionReason === "Other"
                          ? customReason || "Other"
                          : rejectionReason
                        : undefined;
                      const act: "APPROVE" | "REJECT" | "REQUEST_INFO" = openAction && openAction.type === "REJECT"
                        ? "REJECT"
                        : openAction && openAction.type === "APPROVE"
                        ? "APPROVE"
                        : "REQUEST_INFO";
                      sendDecision(selectedRequest.id, act, reasonPayload, remarks);
                    }}
                    disabled={processing === (selectedRequest && selectedRequest.id)}
                  >
                    {processing === (selectedRequest && selectedRequest.id)
                      ? "Processing..."
                      : openAction && openAction.type === "REJECT"
                      ? "Confirm Reject"
                      : openAction && openAction.type === "APPROVE"
                      ? "Confirm Approve"
                      : "Send request info"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
