"use client";

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog } from '@/components/ui/dialog';
import { CheckCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function ResignationForm({ initialUserId, userOptions, onCancel, inDialog = false }: { initialUserId?: string | null; userOptions?: { id: string; name: string }[] | null; onCancel?: () => void; inDialog?: boolean }) {
  const router = useRouter();
  const todayStr = new Date().toISOString().slice(0, 10);
  const [resignationDate, setResignationDate] = useState<string>(todayStr);
  const [reason, setReason] = useState('');
  const [comments, setComments] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [onBehalfUserId, setOnBehalfUserId] = useState<string | null>(initialUserId ?? null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [employeeIdVal, setEmployeeIdVal] = useState<string | null>(null);
  const [employeeNameVal, setEmployeeNameVal] = useState<string | null>(null);
  const [departmentVal, setDepartmentVal] = useState<string | null>(null);
  const [existingRequests, setExistingRequests] = useState<any[] | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!resignationDate || !reason) {
      setError('Please provide resignation date and reason.');
      return;
    }
    // enforce resignation date equals today's date
    if (resignationDate !== todayStr) {
      setError('Resignation date must be today.');
      return;
    }
    const fd = new FormData();
    fd.append('resignationDate', resignationDate);
    fd.append('reason', reason);
    if (onBehalfUserId) fd.append('userId', onBehalfUserId);
    if (comments) fd.append('comments', comments);
    if (attachment) fd.append('attachment', attachment);

    try {
      setSubmitting(true);
      const res = await fetch('/api/resignations/submit', { method: 'POST', body: fd });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.message || 'Failed');
      setSuccess(true);
      // if embedded (onCancel provided), call onCancel to hide the form
      if (onCancel) {
        setTimeout(() => onCancel(), 800);
      } else {
        // otherwise navigate to staff dashboard
        setTimeout(() => router.push('/staff'), 800);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submit failed');
    } finally {
      setSubmitting(false);
    }
  };

  // Load current user details when used by staff
  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        if (!initialUserId && (!userOptions || userOptions.length === 0)) {
          const res = await fetch('/api/users/me');
          const payload = await res.json();
          if (!mounted || !payload?.success) return;
          setEmployeeIdVal(payload.data.employeeId ?? null);
          setEmployeeNameVal(payload.data.name ?? null);
          setDepartmentVal(payload.data.departmentName ?? null);
        } else if (initialUserId) {
          // fetch selected user profile
          const res = await fetch(`/api/users/${initialUserId}`);
          if (!res.ok) return;
          const p = await res.json();
          if (!mounted || !p?.success) return;
          setEmployeeIdVal(p.data.employeeId ?? null);
          setEmployeeNameVal(p.data.name ?? null);
          setDepartmentVal(p.data.departmentName ?? null);
        }
      } catch {
        // ignore
      }
    }
    load();
    return () => { mounted = false; };
  }, [initialUserId, userOptions]);

  // load existing resignation requests for this user (or on-behalf user when selected)
  useEffect(() => {
    let mounted = true;
    async function loadRequests(id?: string | null) {
      try {
        const query = id ? `?userId=${encodeURIComponent(id)}` : '';
        const res = await fetch(`/api/resignations/my${query}`);
        const payload = await res.json();
        if (!mounted || !payload?.success) return;
        setExistingRequests(payload.data || []);
      } catch (err) {
        // ignore
      }
    }
    // prefer onBehalfUserId when set, otherwise try initialUserId or current
    const target = onBehalfUserId ?? initialUserId ?? null;
    loadRequests(target);
    return () => { mounted = false; };
  }, [onBehalfUserId, initialUserId]);

  return (
    <div className={inDialog ? "w-full" : "max-w-2xl mx-auto"}>
      {success ? (
        <>
          <Dialog open={true} onClose={() => { if (onCancel) onCancel(); else router.push('/staff'); }} title="Resignation submitted">
            <div className="flex flex-col items-center gap-4 rounded-2xl bg-gradient-to-b from-emerald-50 to-white p-6 text-center">
              <div className="rounded-full bg-emerald-600/10 p-4">
                <CheckCircle className="h-12 w-12 text-emerald-600" />
              </div>
              <h3 className="text-2xl font-semibold text-slate-900">Resignation submitted</h3>
              <p className="text-sm text-slate-600">Your resignation has been sent to HR for review.</p>
              <div className="mt-3">
                <Button size="sm" onClick={() => { if (onCancel) onCancel(); else router.push('/staff'); }}>OK</Button>
              </div>
            </div>
          </Dialog>
        </>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6 rounded-[32px] border border-slate-200/70 bg-white p-8 shadow-[0_8px_30px_rgba(15,23,42,0.08)]">
          <div className="space-y-2 border-b border-slate-200 pb-4">
            <p className="text-2xl font-semibold tracking-tight">Resignation Form</p>
            <p className="text-sm text-muted-foreground">Submit your resignation request for HR review. Required fields are marked with *</p>
          </div>

          {existingRequests && existingRequests.length > 0 && (
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-sm font-semibold text-slate-900">Existing resignation request{existingRequests.length > 1 ? 's' : ''}</h3>
              <div className="mt-3 space-y-3 text-sm text-slate-700">
                {existingRequests.map((r) => (
                  <div key={r.id} className="rounded-2xl bg-white p-3 shadow-sm">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-slate-900">{r.user?.name ?? r.userId}</p>
                        <p className="text-xs text-slate-500">{new Date(r.resignationDate).toDateString()}</p>
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{r.status || 'Pending'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && <p className="rounded-2xl border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="employeeId">Employee ID</Label>
              <Input id="employeeId" value={employeeIdVal ?? ''} readOnly className="bg-slate-50" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="employeeName">Employee Name</Label>
              <Input id="employeeName" value={employeeNameVal ?? ''} readOnly className="bg-slate-50" />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="department">Department</Label>
              <Input id="department" value={departmentVal ?? ''} readOnly className="bg-slate-50" />
            </div>
            {userOptions && userOptions.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="onBehalf">Submit on behalf of</Label>
                <select id="onBehalf" value={onBehalfUserId ?? ''} onChange={(e) => setOnBehalfUserId(e.target.value || null)} className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10">
                  <option value="">(Select employee)</option>
                  {userOptions.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="resignationDate">Resignation date *</Label>
              <Input id="resignationDate" type="date" value={resignationDate} readOnly />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reason">Reason for resignation *</Label>
              <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} required rows={4} />
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="comments">Additional comments</Label>
              <Textarea id="comments" value={comments} onChange={(e) => setComments(e.target.value)} rows={4} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="attachment">Attachment (optional)</Label>
              <input id="attachment" type="file" onChange={(e) => setAttachment(e.target.files?.[0] ?? null)} className="block w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10" />
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button type="submit" className="flex-1" disabled={submitting}>{submitting ? 'Submitting...' : 'Submit Resignation'}</Button>
            <Button type="button" variant="secondary" onClick={() => { if (onCancel) onCancel(); }} disabled={submitting}>Cancel</Button>
          </div>
        </form>
      )}
    </div>
  );
}
