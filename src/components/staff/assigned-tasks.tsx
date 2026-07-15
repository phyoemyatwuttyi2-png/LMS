"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { isCompletedTaskStatus, shouldShowOverdueState } from '@/lib/task-status';

type Task = any;

function ExtendForm({ taskId, onClose, onFeedback, currentProgress, onRequested }: { taskId?: string, onClose: () => void, onFeedback: (message: string, type: 'success' | 'error') => void, currentProgress?: number, onRequested?: (taskId?: string, progress?: number) => void }) {
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/extension/request`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestedDueDate: date, reason, progress: currentProgress }) });
        const j = await res.json().catch(() => ({}));
        if (res.ok && j?.success) {
          onFeedback('Extend request submitted', 'success');
          // prefer server returned task data
          if (j.data && j.data.id) onRequested?.(taskId, j.data.progress);
          else onRequested?.(taskId, currentProgress);
          onClose();
        } else {
          onFeedback(j?.message || 'Failed to submit extend request', 'error');
        }
    } catch (e) {
      console.error(e);
      onFeedback('Failed to submit extend request', 'error');
    }
    setLoading(false);
  };

  return (
    <div>
      <label className="block text-xs">New due date</label>
      <input type="date" value={date} onChange={e => setDate(e.target.value)} className="border w-full p-2 rounded mb-2" />
      <label className="block text-xs">Reason</label>
      <textarea value={reason} onChange={e => setReason(e.target.value)} className="border w-full p-2 rounded mb-2" />
      <div className="flex gap-2 justify-end">
        <Button size="sm" variant="outline" onClick={onClose}>Cancel</Button>
        <Button size="sm" onClick={submit} disabled={loading}>{loading ? 'Sending...' : 'Submit'}</Button>
      </div>
    </div>
  );
}

export default function AssignedTasksClient() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [extendModal, setExtendModal] = useState<{ open: boolean, taskId?: string, title?: string }>({ open: false });
  const [filter, setFilter] = useState<'all'|'OPEN'|'IN_PROGRESS'|'COMPLETED'>('all');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [currentProgress, setCurrentProgress] = useState<number | undefined>(undefined);

  const handleFeedback = (message: string, type: 'success' | 'error') => {
    setFeedback({ message, type });
    window.setTimeout(() => setFeedback(null), 3500);
  };

  useEffect(() => {
    let mounted = true;
    const fetchTasks = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/tasks/list');
        const j = await res.json();
        if (j?.success && mounted) {
          // Merge persisted tasks with any existing local optimistic/temp state
          setTasks(prev => {
            const prevMap = new Map(prev.map(p => [p.id, p]));
            return (j.data || []).map((nt: any) => {
              const existing = prevMap.get(nt.id) || {};
              // derive persisted progress: prefer explicit `progress` field, fall back to history
              const persisted = nt.progress !== undefined ? nt.progress : getProgress(nt);
                // prefer local temp progress, then persisted, then saved from existing state
                const saved = existing.__tempProgress ?? (persisted !== undefined ? persisted : existing.__savedProgress ?? 0);
              // Normalize status from persisted progress: treat >=100% as completed
              if ((persisted || saved) >= 100 && nt.status !== 'EXTENSION_REQUESTED' && nt.status !== 'EXTENSION_APPROVED') {
                nt.status = 'COMPLETED';
              }
              const temp = existing.__tempProgress;
              // Disable local started flag by default — user must click Start Task to enable progress updates.
              // Existing tasks already in progress should remain enabled.
              const started = existing.__started ?? nt.status === 'IN_PROGRESS';
              return { ...nt, __savedProgress: saved, __tempProgress: temp, __started: started, __locked: existing.__locked ?? false };
            });
          });
        }
      } catch (e) { console.error(e); }
      setLoading(false);
    };
    fetchTasks();
    const iv = setInterval(fetchTasks, 8000);
    return () => { mounted = false; clearInterval(iv); };
  }, []);

  const updateStatus = async (id: string, status: string) => {
    try {
      const res = await fetch(`/api/tasks/${id}/update`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
      const j = await res.json();
      if (j?.success) setTasks(prev => prev.map(t => {
        if (t.id !== id) return t;
        // preserve local UI progress state if the server response does not include it explicitly
        const existing = t;
        const existingProgress = existing.__savedProgress ?? existing.progress ?? getProgress(existing) ?? 0;
        const finalProgress = j.data?.progress ?? existingProgress ?? 0;
        const finalStatus = finalProgress >= 100 ? 'COMPLETED' : (j.data?.status ?? existing.status);
        return {
          ...j.data,
          status: finalStatus,
          __savedProgress: finalProgress,
            __tempProgress: existing.__tempProgress,
          __started: finalStatus === 'IN_PROGRESS' || existing.__started,
        };
      }));
      else alert('Update failed');
    } catch (err) { console.error(err); alert('Failed'); }
  };

  const saveProgress = async (id: string, progress: number) => {
    try {
      const res = await fetch(`/api/tasks/${id}/progress`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ progress }) });
      const j = await res.json();
      if (j?.success) {
        // update single task from returned data and preserve local flags
        if (j.data) {
          setTasks(prev => prev.map(t => {
            if (t.id !== id) return t;
            const existingProgress = t.__savedProgress ?? t.progress ?? getProgress(t) ?? 0;
            const finalProgress = j.data?.progress ?? progress ?? existingProgress ?? 0;
            const finalStatus = (finalProgress >= 100) ? 'COMPLETED' : (j.data?.status ?? t.status);
            return {
              ...t,
              ...j.data,
              status: finalStatus,
              __savedProgress: finalProgress,
              __tempProgress: undefined,
              __started: finalStatus === 'IN_PROGRESS' || t.__started,
            };
          }));
        } else {
          const list = await (await fetch('/api/tasks/list')).json();
          if (list?.success) setTasks(list.data || []);
        }
      } else alert('Save failed');
    } catch (e) { console.error(e); alert('Failed to save progress'); }
  };

  const getProgress = (t: Task) => {
    const hist = (t.history || []).slice().reverse();
    for (const h of hist) {
      if (h.action === 'PROGRESS_UPDATED') {
        try {
          const p = JSON.parse(h.details || '{}');
          if (p.progress !== undefined) return Number(p.progress);
        } catch (e) { }
      }
    }
    return undefined;
  };

  const sanitizeProgressValue = (value: unknown) => {
    const num = typeof value === 'string' ? Number(value) : Number(value ?? 0);
    if (Number.isNaN(num) || !Number.isFinite(num)) return 0;
    return Math.min(100, Math.max(0, Math.round(num)));
  };

  const getManagerFeedbackText = (response: any) => {
    if (!response?.details) {
      return response.action === 'EXTENSION_APPROVED'
        ? 'Manager approved the requested extension.'
        : 'Manager rejected the requested extension.';
    }

    if (typeof response.details === 'string') {
      try {
        const parsed = JSON.parse(response.details);
        if (parsed && typeof parsed === 'object') {
          return parsed.newDueDate ? `New due date set to ${parsed.newDueDate}` : JSON.stringify(parsed);
        }
      } catch {
        return response.details;
      }
    }

    return String(response.details);
  };

  const getOverdueBadge = (dueDate?: string | Date) => {
    if (!dueDate) return null;
    const due = new Date(dueDate);
    if (Number.isNaN(due.getTime())) return null;

    const now = new Date();
    const dueDateOnly = new Date(due.getFullYear(), due.getMonth(), due.getDate());
    const todayDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.floor((todayDateOnly.getTime() - dueDateOnly.getTime()) / (1000 * 60 * 60 * 24));
    const overdue = diffDays > 0 ? diffDays : 0;
    if (overdue <= 0) return null;

    if (overdue === 1) return { text: '1d overdue', className: 'bg-yellow-300 text-slate-900' };
    if (overdue === 2) return { text: '2d overdue', className: 'bg-orange-400 text-white' };
    return { text: `${overdue}d overdue`, className: 'bg-red-500 text-white' };
  };

  const getManagerName = (response: any) => {
    return response?.actor?.name || response?.actorName || response?.actorId || 'Manager';
  };

  const getExtensionDecision = (task: Task) => {
    return (task.history || []).find((h: any) => h.action === 'EXTENSION_APPROVED' || h.action === 'EXTENSION_REJECTED')?.action;
  };

  const isTaskOverdue = (task: Task) => {
    return shouldShowOverdueState(task);
  };

  const getTaskStatusLabel = (task: Task) => {
    const decision = getExtensionDecision(task);
    const overdue = isTaskOverdue(task) && !isCompletedTaskStatus(task.status) && task.status !== 'EXTENSION_REQUESTED';
    const progress = task.__tempProgress ?? task.__savedProgress ?? task.progress ?? getProgress(task) ?? 0;
    if (decision === 'EXTENSION_REJECTED') return 'Rejected';
    if (overdue) return 'Overdue';
    if (progress >= 100 || task.status === 'COMPLETED') return 'Completed';
    if (decision === 'EXTENSION_APPROVED') return task.status === 'EXTENSION_REQUESTED' ? 'In Progress' : task.status;
    if (task.status === 'IN_PROGRESS') return 'In Progress';
    if (task.status === 'EXTENSION_REQUESTED') return 'Extension Requested';
    return 'Pending';
  };

  const getTaskProgress = (t: Task) => sanitizeProgressValue(t.__tempProgress ?? t.__savedProgress ?? t.progress ?? getProgress(t) ?? 0);

  const isTaskCompleted = (t: Task) => {
    const p = getTaskProgress(t);
    return p >= 100 || isCompletedTaskStatus(t.status);
  };

  const filtered = tasks.filter(t => {
    if (filter === 'all') return true;
    if (filter === 'OPEN') return t.status === 'OPEN' || t.status === 'PENDING' || t.status === 'ASSIGNED';
    if (filter === 'COMPLETED') return isTaskCompleted(t);
    if (filter === 'IN_PROGRESS') return !isTaskCompleted(t) && t.status === 'IN_PROGRESS';
    return t.status === filter;
  });

  const activeTasks = filtered.filter(t => !isTaskCompleted(t));
  const completedTasks = filtered.filter(t => isTaskCompleted(t));

  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-[28px] border border-slate-200 bg-white p-8 shadow-sm ring-1 ring-slate-200/50">
          <div className="space-y-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-200/70">
              <div className="space-y-2">
                <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Assigned Tasks</h2>
                <p className="max-w-2xl text-sm leading-6 text-slate-500">Track your assignments, update progress, and request extensions in a clean, easy-to-read layout.</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-3 py-2 shadow-sm">
                  <label htmlFor="task-filter" className="text-sm font-medium text-slate-600">Filter</label>
                  <select
                    id="task-filter"
                    value={filter}
                    onChange={e => setFilter(e.target.value as any)}
                    className="bg-transparent text-sm outline-none"
                  >
                    <option value="all">All</option>
                    <option value="OPEN">Pending</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>
                <Button size="sm" variant="outline" className="h-10 px-4" onClick={() => { setFilter('all'); }}>
                  Clear
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {loading ? <div className="mt-6 rounded-[28px] border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200/30">Loading…</div> : null}

      <div className="mt-6 space-y-3">
        {activeTasks.length === 0 && completedTasks.length === 0 && !loading ? (
          <div className="rounded-[28px] border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200/50">
            No tasks match the selected filter.
          </div>
        ) : null}

        {activeTasks.map(t => {
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => router.push(`/tasks/${t.id}`)}
              className="w-full rounded-[24px] border px-5 py-4 text-left transition border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-base font-semibold text-slate-900">{t.title || 'Untitled task'}</span>
                <span className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                  {getTaskStatusLabel(t)}
                </span>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-500 line-clamp-1">{t.description || 'No task description available.'}</p>
            </button>
          );
        })}

        {completedTasks.length > 0 ? (
          <div className="space-y-3">
            {completedTasks.map(t => (
              <button
                key={t.id}
                type="button"
                onClick={() => router.push(`/tasks/${t.id}`)}
                className="w-full rounded-[24px] border px-5 py-4 text-left transition border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
              >
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-base font-semibold text-slate-900">{t.title || 'Untitled task'}</span>
                  <span className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">Completed</span>
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-500 line-clamp-1">{t.description || 'No task description available.'}</p>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {feedback ? (
        <div className={`mx-auto max-w-4xl rounded-[28px] border px-4 py-3 text-sm font-medium ${feedback.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
          {feedback.message}
        </div>
      ) : null}


      {extendModal.open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black opacity-50" onClick={() => setExtendModal({ open: false })} />
          <div className="bg-white p-4 rounded shadow-lg z-10 w-full max-w-md">
            <h3 className="font-semibold mb-2">Extend Request for: {extendModal.title}</h3>
            <ExtendForm
              taskId={extendModal.taskId}
              onClose={() => setExtendModal({ open: false })}
              onFeedback={handleFeedback}
              currentProgress={currentProgress}
              onRequested={(taskId, progress) => {
                if (!taskId) return;
                setTasks(prev => prev.map(t => {
                  if (t.id !== taskId) return t;
                  const saved = progress !== undefined ? progress : t.__savedProgress ?? t.progress ?? getProgress(t) ?? 0;
                  return { ...t, status: 'EXTENSION_REQUESTED', __savedProgress: saved, __tempProgress: undefined, __started: false };
                }));
              }}
            />
          </div>
        </div>
      ) : null}

      {filtered.length === 0 && !loading ? <div className="text-sm text-muted-foreground">No tasks found.</div> : null}
    </div>
  );
}
