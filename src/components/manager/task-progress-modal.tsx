"use client";

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';

export default function TaskProgressModal({ task, onClose, onUpdated }: any) {
  const [details, setDetails] = useState<any>(task);
  const [processingAction, setProcessingAction] = useState<'accept' | 'reject' | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => { setDetails(task); }, [task]);

  const initialDecision = (details?.history || task.history || []).find((h:any) => h.action === 'EXTENSION_APPROVED' || h.action === 'EXTENSION_REJECTED');
  const [localDecision, setLocalDecision] = useState<any | null>(initialDecision || null);
  const decided = !!localDecision;

  useEffect(() => {
    const nextDecision = (task.history || []).find((h: any) => h.action === 'EXTENSION_APPROVED' || h.action === 'EXTENSION_REJECTED');
    setLocalDecision(nextDecision || null);
  }, [task.history]);

  const approveExtension = async () => {
    if (processingAction) return;
    if (!details?.extensionReason) return alert('No extension request');
    let parsed = null;
    try { parsed = JSON.parse(details.extensionReason); } catch (e) { parsed = { requestedDueDate: details.dueDate, reason: details.extensionReason }; }
    const newDue = parsed.requestedDueDate || prompt('Enter new due date (YYYY-MM-DD)', parsed.requestedDueDate || '');
    if (!newDue) return;
    setProcessingAction('accept');
    setMessage(null);
    try {
      const res = await fetch(`/api/tasks/${task.id}/extension/decide`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'accept', newDueDate: newDue }) });
      const j = await res.json();
      if (j?.success) {
        setLocalDecision({ action: 'EXTENSION_APPROVED', id: j.historyId });
        setMessage('Extension approved');
        onUpdated?.();
      } else {
        setMessage(j?.message || 'Failed to approve extension');
      }
    } catch (e) {
      console.error(e);
      setMessage('Error approving extension');
    } finally {
      setProcessingAction(null);
    }
  };

  const rejectExtension = async () => {
    if (processingAction) return;
    if (!details?.extensionReason) return alert('No extension request');
    if (!confirm('Reject extension request?')) return;
    setProcessingAction('reject');
    setMessage(null);
    try {
      const res = await fetch(`/api/tasks/${task.id}/extension/decide`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reject' }) });
      const j = await res.json();
      if (j?.success) {
        setLocalDecision({ action: 'EXTENSION_REJECTED', id: j.historyId });
        setMessage('Extension rejected');
        onUpdated?.();
      } else {
        setMessage(j?.message || 'Failed to reject extension');
      }
    } catch (e) {
      console.error(e);
      setMessage('Error rejecting extension');
    } finally {
      setProcessingAction(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div className="w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex flex-col gap-4 border-b border-slate-200 bg-slate-50 p-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold text-slate-900">{task.title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{task.description || 'Review extension details and make a final decision.'}</p>
          </div>
          <div className="text-sm text-slate-500">Created: {new Date(task.createdAt).toLocaleString()}</div>
        </div>

        <div className="space-y-6 p-6">
          <div className="space-y-3">
            <div className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">Extension Request</div>
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-700">
              {details?.extensionReason ? (
                (() => {
                  try {
                    const parsed = JSON.parse(details.extensionReason);
                    return (
                      <div className="space-y-3">
                        <div>
                          <div className="font-medium text-slate-800">Requested Due Date</div>
                          <div className="mt-1 text-slate-600">{parsed.requestedDueDate || '—'}</div>
                        </div>
                        <div>
                          <div className="font-medium text-slate-800">Reason</div>
                          <div className="mt-1 text-slate-600">{parsed.reason || '—'}</div>
                        </div>
                      </div>
                    );
                  } catch (e) {
                    return <div>{details.extensionReason}</div>;
                  }
                })()
              ) : (
                <div className="text-slate-500">No extension request is available for this task.</div>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-5">
            {localDecision ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-2">
                  <div className={`inline-flex items-center rounded-full px-4 py-2 text-sm font-semibold ${localDecision.action === 'EXTENSION_APPROVED' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-rose-100 text-rose-800 border border-rose-200'}`}>
                    {localDecision.action === 'EXTENSION_APPROVED' ? 'Approved' : 'Rejected'}
                  </div>
                  <p className="text-sm text-slate-500">This decision has been saved. No further action is possible.</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-slate-500">Approve or reject the extension request below to confirm the final status.</p>
                <div className="flex flex-wrap gap-3">
                  <Button
                    onClick={rejectExtension}
                    disabled={processingAction !== null || !details?.extensionReason || decided}
                    className="bg-red-600 hover:bg-red-700 text-white"
                    size="sm"
                  >
                    {processingAction === 'reject' ? 'Processing…' : 'Reject'}
                  </Button>
                  <Button
                    onClick={approveExtension}
                    disabled={processingAction !== null || !details?.extensionReason || decided}
                    size="sm"
                    className="bg-green-600 hover:bg-green-700 text-white"
                  >
                    {processingAction === 'accept' ? 'Processing…' : 'Approve'}
                  </Button>
                </div>
              </div>
            )}
          </div>

          {message ? <div className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">{message}</div> : null}

          <div className="mt-3 flex justify-end">
            <Button onClick={onClose} size="sm" className="bg-slate-100 text-slate-700 hover:bg-slate-200">
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
