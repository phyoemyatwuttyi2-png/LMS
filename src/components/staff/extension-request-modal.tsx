"use client";

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';

export default function ExtensionRequestModal({ task, onClose, onSubmitted }: any) {
  const [requestedDate, setRequestedDate] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!requestedDate) return alert('Select a date');
    setLoading(true);
    try {
      const progress = task.__tempProgress ?? task.__savedProgress ?? task.progress ?? undefined;
      const res = await fetch(`/api/tasks/${task.id}/extension/request`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestedDueDate: requestedDate, reason, progress }) });
      const j = await res.json();
      if (j?.success) {
        // prefer server-returned task data when available
        onSubmitted?.(j.data ?? null);
        onClose?.();
      } else alert(j?.message || 'Failed');
    } catch (e) { console.error(e); alert('Error'); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
      <div className="bg-white rounded p-6 w-full max-w-lg">
        <div className="flex justify-between items-center mb-4">
          <div className="text-lg font-semibold">Request Extension for: {task.title}</div>
          <button onClick={onClose} className="text-muted-foreground">Close</button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-sm font-medium">New proposed end date</label>
            <input type="date" className="mt-1 p-2 border rounded w-full" value={requestedDate} onChange={e => setRequestedDate(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium">Reason</label>
            <textarea rows={4} className="mt-1 p-2 border rounded w-full" value={reason} onChange={e => setReason(e.target.value)} />
          </div>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={loading}>{loading ? 'Requesting...' : 'Request Extension'}</Button>
        </div>
      </div>
    </div>
  );
}
