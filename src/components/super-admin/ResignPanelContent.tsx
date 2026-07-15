"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import StatusBadge from "@/components/super-admin/status-badge";

type ResignationRecord = {
  id: string;
  user?: {
    name?: string | null;
    employeeId?: string | null;
    departmentName?: string | null;
    position?: string | null;
  };
  resignationDate?: string;
  reason?: string | null;
  status?: string | null;
  createdAt?: string;
};

export default function ResignPanelContent() {
  const [items, setItems] = useState<ResignationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<"ACCEPT" | "REJECT">("ACCEPT");

  async function load() {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/super-admin/resignations/list", { cache: "no-store" });
      const payload = await res.json();

      if (!res.ok || !payload?.success) {
        setError(payload?.message || "Unable to load manager resignation requests.");
        setItems([]);
      } else {
        setItems(payload.data ?? []);
      }
    } catch (err) {
      setError("Unable to load manager resignation requests.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAction(id: string, action: "ACCEPT" | "REJECT") {
    if (actionLoadingId) return;
    setConfirmId(id);
    setConfirmAction(action);
    setConfirmOpen(true);
  }

  async function performAction(id: string, action: "ACCEPT" | "REJECT") {
    if (actionLoadingId) return;

    setActionLoadingId(id);
    try {
      const res = await fetch("/api/hr-admin/resignations/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const payload = await res.json();
      if (!res.ok || !payload?.success) {
        throw new Error(payload?.message || "Failed to update request.");
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setActionLoadingId(null);
    }
  }

  function onConfirmDialog() {
    if (!confirmId) return;
    setConfirmOpen(false);
    performAction(confirmId, confirmAction);
  }

  function onCancelDialog() {
    setConfirmOpen(false);
    setConfirmId(null);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.24em] text-slate-500">Manager Resignations</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900">Review manager resignation requests</h2>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm text-slate-500">Review queue</p>
            <p className="text-2xl font-semibold text-slate-900">{loading ? "Loading requests..." : `${items.length} request${items.length === 1 ? "" : "s"}`}</p>
          </div>
          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            Refresh
          </Button>
        </div>

        {error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">No manager resignation requests found.</div>
        ) : (
          <div className="overflow-hidden rounded-3xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-slate-600">
                <tr>
                  <th className="px-4 py-4 font-semibold">Employee</th>
                  <th className="px-4 py-4 font-semibold">Employee ID</th>
                  <th className="px-4 py-4 font-semibold">Department</th>
                  <th className="px-4 py-4 font-semibold">Position</th>
                  <th className="px-4 py-4 font-semibold">Last Day</th>
                  <th className="px-4 py-4 font-semibold">Reason</th>
                  <th className="px-4 py-4 font-semibold">Status</th>
                  <th className="px-4 py-4 font-semibold">Submitted</th>
                  <th className="px-4 py-4 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-4 font-medium text-slate-900">{item.user?.name ?? "—"}</td>
                    <td className="px-4 py-4 text-slate-600">{item.user?.employeeId ?? "—"}</td>
                    <td className="px-4 py-4 text-slate-600">{item.user?.departmentName ?? "—"}</td>
                    <td className="px-4 py-4 text-slate-600">{item.user?.position ?? "—"}</td>
                    <td className="px-4 py-4 text-slate-600">{item.resignationDate ? new Date(item.resignationDate).toLocaleDateString() : "—"}</td>
                    <td className="px-4 py-4 max-w-[18rem] truncate text-slate-600">{item.reason ?? "—"}</td>
                    <td className="px-4 py-4"><StatusBadge status={item.status ?? "PENDING_MANAGER"} /></td>
                    <td className="px-4 py-4 text-slate-500">{item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "—"}</td>
                    <td className="px-4 py-4">
                      {item.status === "PENDING_MANAGER" || item.status === "PENDING_SUPERADMIN" ? (
                        <div className="flex flex-col gap-2">
                          <Button size="sm" onClick={() => handleAction(item.id, "ACCEPT")} disabled={Boolean(actionLoadingId)}>
                            Approve
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => handleAction(item.id, "REJECT")} disabled={Boolean(actionLoadingId)}>
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">No action available</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog
        open={confirmOpen}
        onClose={onCancelDialog}
        title={confirmAction === "ACCEPT" ? "Confirm approval" : "Confirm rejection"}
        description={`Are you sure you want to ${confirmAction === "ACCEPT" ? "approve" : "reject"} this resignation request?`}
        size="sm"
      >
        <div className="flex gap-2 justify-end">
          <Button type="button" variant="ghost" onClick={onCancelDialog}>
            Cancel
          </Button>
          <Button type="button" onClick={onConfirmDialog} disabled={!confirmId || Boolean(actionLoadingId)}>
            {actionLoadingId ? "Processing..." : "Confirm"}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
