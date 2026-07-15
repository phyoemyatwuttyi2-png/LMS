"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useRouter } from "next/navigation";

export default function ResignationActions({ id, status }: { id: string; status: string | null }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const isPending = status === 'PENDING_MANAGER';

  async function action(a: string) {
    if (loading || !isPending) return;
    setLoading(true);
    try {
      const res = await fetch("/api/hr-admin/resignations/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: a }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.message || 'Failed');
      // refresh server-rendered content
      router.refresh();
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setLoading(false);
    }
  }

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  function openConfirm(a: string) {
    setPendingAction(a);
    setConfirmOpen(true);
  }

  function closeConfirm() {
    setConfirmOpen(false);
    setPendingAction(null);
  }

  async function onConfirm() {
    if (!pendingAction) return;
    await action(pendingAction);
    closeConfirm();
  }

  return (
    <div className="flex gap-2">
      {!isPending ? (
        <span className="text-sm text-slate-500">No actions available</span>
      ) : (
        <>
          <Button size="sm" variant="destructive" onClick={() => openConfirm('REJECT')} disabled={loading}>
            {loading ? '...' : 'Reject'}
          </Button>
          <Button size="sm" onClick={() => openConfirm('ACCEPT')} disabled={loading}>
            {loading ? '...' : 'Accept'}
          </Button>
        </>
      )}
      <Dialog
        open={confirmOpen}
        onClose={closeConfirm}
        title={pendingAction === 'ACCEPT' ? 'Confirm approval' : 'Confirm rejection'}
        description={pendingAction === 'ACCEPT' ? 'Accept this resignation request?' : 'Reject this resignation request?'}
        size="sm"
      >
        <div className="flex gap-2 justify-end">
          <Button type="button" variant="ghost" onClick={closeConfirm}>
            Cancel
          </Button>
          <Button type="button" onClick={onConfirm} disabled={loading}>
            {loading ? 'Processing...' : 'Confirm'}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
