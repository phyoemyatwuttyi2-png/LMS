"use client";

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { isCompletedTaskStatus, shouldShowOverdueState } from '@/lib/task-status';

type Task = any;

type ExtendFormProps = {
  taskId?: string;
  onClose: () => void;
  onFeedback: (message: string, type: 'success' | 'error') => void;
  currentProgress?: number;
  onRequested?: (taskId?: string, progress?: number) => void;
};

function ExtendForm({ taskId, onClose, onFeedback, currentProgress, onRequested }: ExtendFormProps) {
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!taskId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}/extension/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestedDueDate: date, reason, progress: currentProgress }),
      });
        const j = await res.json().catch(() => ({}));
        if (res.ok && j?.success) {
          onFeedback('Extend request submitted', 'success');
          // prefer server returned progress when present
          if (j.data && j.data.progress !== undefined) onRequested?.(taskId, j.data.progress);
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
      <input
        type="date"
        value={date}
        onChange={e => setDate(e.target.value)}
        className="border w-full p-2 rounded mb-2"
      />
      <label className="block text-xs">Reason</label>
      <textarea
        value={reason}
        onChange={e => setReason(e.target.value)}
        className="border w-full p-2 rounded mb-2"
      />
      <div className="flex gap-2 justify-end">
        <Button size="sm" variant="outline" onClick={onClose}>Cancel</Button>
        <Button size="sm" onClick={submit} disabled={loading}>{loading ? 'Sending...' : 'Submit'}</Button>
      </div>
    </div>
  );
}

export default function TaskDetail({ taskId, backUrl }: { taskId: string; backUrl: string }) {
  const router = useRouter();
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentProgress, setCurrentProgress] = useState<number | undefined>(undefined);
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [extendModal, setExtendModal] = useState<{ open: boolean; taskId?: string; title?: string; currentProgress?: number }>({ open: false });

  const handleFeedback = (message: string, type: 'success' | 'error') => {
    setFeedback({ message, type });
    window.setTimeout(() => setFeedback(null), 3500);
  };

  const getProgress = (t: Task) => {
    const hist = (t.history || []).slice().reverse();
    for (const h of hist) {
      if (h.action === 'PROGRESS_UPDATED') {
        try {
          const p = JSON.parse(h.details || '{}');
          if (p.progress !== undefined) return Number(p.progress);
        } catch {
          // ignore malformed history details
        }
      }
    }
    return undefined;
  };

  const getOverdueBadge = (dueDate?: string | Date) => {
    if (!dueDate) return null;
    const due = new Date(dueDate);
    if (Number.isNaN(due.getTime())) return null;
    const now = new Date();
    if (now <= due) return null;

    const diffDays = Math.floor((now.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
    const overdue = diffDays > 0 ? diffDays : 1;
    if (overdue === 1) return { text: '1d overdue', className: 'bg-yellow-300 text-slate-900' };
    if (overdue === 2) return { text: '2d overdue', className: 'bg-orange-400 text-white' };
    return { text: `${overdue}d overdue`, className: 'bg-red-500 text-white' };
  };

  const getExtensionDecision = (task: Task) => {
    return (task.history || []).find((h: any) => h.action === 'EXTENSION_APPROVED' || h.action === 'EXTENSION_REJECTED')?.action;
  };

  const getTaskProgress = (task: Task) => sanitizeProgressValue(task.__tempProgress ?? task.__savedProgress ?? task.progress ?? getProgress(task) ?? 0);

  const getNormalizedTask = (task: Task) => {
    const progress = sanitizeProgressValue(task.__tempProgress ?? task.__savedProgress ?? task.progress ?? getProgress(task) ?? 0);
    if (progress >= 100 && !isCompletedTaskStatus(task.status) && task.status !== 'EXTENSION_REQUESTED' && task.status !== 'EXTENSION_APPROVED') {
      return { ...task, status: 'COMPLETED' };
    }
    return task;
  };

  const getTaskStatusLabel = (task: Task, progress?: number) => {
    const normalizedTask = getNormalizedTask(task);
    const decision = getExtensionDecision(normalizedTask);
    const overdue = shouldShowOverdueState(normalizedTask);
    const normalizedProgress = typeof progress === 'number' ? progress : getTaskProgress(normalizedTask);
    if (decision === 'EXTENSION_REJECTED' && !overdue) return 'In Progress';
    if (decision === 'EXTENSION_REJECTED') return 'Rejected';
    if (overdue && normalizedTask.status !== 'EXTENSION_REQUESTED') return 'Overdue';
    if (normalizedProgress >= 100 || isCompletedTaskStatus(normalizedTask.status)) return 'Completed';
    if (decision === 'EXTENSION_APPROVED') return normalizedTask.status === 'EXTENSION_REQUESTED' ? 'In Progress' : normalizedTask.status;
    if (normalizedTask.status === 'IN_PROGRESS') return 'In Progress';
    if (normalizedTask.status === 'EXTENSION_REQUESTED') return 'Extension Requested';
    return 'Pending';
  };

  const fetchTask = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/tasks/${taskId}`);
      if (!res.ok) {
        setTask(null);
        return;
      }
      const data = await res.json();
      if (data?.success) {
        const loaded = data.data;
        const persisted = loaded.progress ?? getProgress(loaded) ?? 0;
        // prefer persisted client-side temporary progress stored in localStorage to avoid reset
        let localTemp: number | undefined = undefined;
        try {
          const k = `task_progress_tmp_${loaded.id}`;
          const v = typeof window !== 'undefined' ? localStorage.getItem(k) : null;
          if (v !== null) localTemp = sanitizeProgressValue(Number(v));
        } catch (e) { /* ignore localStorage */ }
        // debug: log what we received and what we will initialize the slider with
        try {
          console.debug('task-detail: fetchTask loaded:', { id: loaded.id, progress: loaded.progress, serverTemp: loaded.__tempProgress, localTemp });
        } catch (e) { }
        const tempFromServer = typeof loaded.__tempProgress !== 'undefined' ? loaded.__tempProgress as number : undefined;
        const initProgress = typeof localTemp !== 'undefined' ? localTemp : (typeof tempFromServer !== 'undefined' ? tempFromServer : persisted);
        // initialize the slider control from preserved temp or saved progress BEFORE updating task state
        setCurrentProgress(sanitizeProgressValue(typeof initProgress === 'number' ? initProgress : Number(initProgress)));
        setTask((prev) => {
          const existingTempLocal = (prev && prev.id === loaded.id) ? prev.__tempProgress : undefined;
          const tempToUse = existingTempLocal !== undefined ? existingTempLocal : tempFromServer;
          const started = (prev && prev.id === loaded.id) ? prev.__started ?? (loaded.status === 'IN_PROGRESS') : (loaded.status === 'IN_PROGRESS');
          return {
            ...loaded,
            __savedProgress: persisted,
            __tempProgress: tempToUse,
            __started: started,
          };
        });
      } else {
        setTask(null);
      }
    } catch (e) {
      console.error(e);
      setTask(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTask();
    const iv = setInterval(fetchTask, 20000);
    return () => clearInterval(iv);
  }, [taskId]);

  useEffect(() => {
    if (!task) return;
    setCurrentProgress(getTaskProgress(task));
  }, [task]);

  const updateStatus = async (id: string, status: string) => {
    try {
      const res = await fetch(`/api/tasks/${id}/update`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (data?.success) {
        setTask((prev: Task | null) => {
          if (!prev) return prev;
          const existingProgress = prev.__savedProgress ?? prev.progress ?? getProgress(prev) ?? 0;
          return {
            ...prev,
            ...data.data,
            __savedProgress: data.data?.progress ?? existingProgress,
            __tempProgress: undefined,
            __started: data.data?.status === 'IN_PROGRESS' || prev.__started,
          };
        });
      } else {
        handleFeedback('Unable to update task status.', 'error');
      }
    } catch (err) {
      console.error(err);
      handleFeedback('Failed to update task status.', 'error');
    }
  };

  const saveProgress = async (id: string, progress: number) => {
    try {
      const res = await fetch(`/api/tasks/${id}/progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progress }),
      });
      const data = await res.json();
      if (data?.success) {
        setTask((prev: Task | null) => {
          if (!prev) return prev;
          const existingProgress = prev.__savedProgress ?? prev.progress ?? getProgress(prev) ?? 0;
          const finalProgress = data.data?.progress ?? progress ?? existingProgress ?? 0;
          const finalStatus = finalProgress >= 100 ? 'COMPLETED' : (data.data?.status ?? prev.status);
          // keep the UI slider in sync with persisted progress
          try { setCurrentProgress(finalProgress); } catch (e) { /* ignore in render */ }
          return {
            ...prev,
            ...data.data,
            status: finalStatus,
            __savedProgress: finalProgress,
            __tempProgress: undefined,
            __started: finalStatus === 'IN_PROGRESS' || prev.__started,
          };
        });
        // clear any temporary localStorage entry now that progress is persisted
        try {
          const k = `task_progress_tmp_${id}`;
          localStorage.removeItem(k);
        } catch (e) { /* ignore */ }
        return true;
      }
      handleFeedback('Unable to save progress.', 'error');
      return false;
    } catch (e) {
      console.error(e);
      handleFeedback('Failed to save progress.', 'error');
      return false;
    }
  };

  const sanitizeProgressValue = (value: unknown) => {
    const num = typeof value === 'string' ? Number(value) : Number(value ?? 0);
    if (Number.isNaN(num) || !Number.isFinite(num)) return 0;
    return Math.min(100, Math.max(0, Math.round(num)));
  };

  const updateTempProgress = (progress: number) => {
    if (!task) return;
    const decision = getExtensionDecision(task);
    const taskIsOverdue = shouldShowOverdueState(task);
    if (decision === 'EXTENSION_APPROVED' || (decision === 'EXTENSION_REJECTED' && taskIsOverdue)) return;
    const safeProgress = sanitizeProgressValue(progress);
    setCurrentProgress(safeProgress);
    setTask((prev: Task | null) => prev ? { ...prev, __tempProgress: safeProgress } : prev);
    try {
      const k = `task_progress_tmp_${task.id}`;
      localStorage.setItem(k, String(safeProgress));
    } catch (e) { /* ignore localStorage errors */ }
    // If user reaches 100%, persist immediately and mark completed
    if (safeProgress >= 100) {
      // fire-and-forget save; saveProgress will update local state when done
      void saveProgress(task.id, safeProgress).catch(() => {
        // saveProgress handles its own errors; nothing more to do here
      });
    }
  };

  if (loading && !task) {
    return <div className="p-6 text-sm text-slate-600">Loading task details…</div>;
  }

  if (!task) {
    return <div className="p-6 text-sm text-rose-700">Task not found or you do not have permission to view it.</div>;
  }

  const selectedTask = task;
  const selectedTaskExtensionDecision = getExtensionDecision(selectedTask);
  const isExtensionRejected = selectedTaskExtensionDecision === 'EXTENSION_REJECTED';
  const isExtensionApproved = selectedTaskExtensionDecision === 'EXTENSION_APPROVED';
  const selectedTaskIsOverdue = selectedTask ? shouldShowOverdueState(selectedTask) : false;
  const isExtensionRejectedAndOverdue = isExtensionRejected && selectedTaskIsOverdue;
  const displayedProgress = typeof currentProgress === 'number' ? sanitizeProgressValue(currentProgress) : (selectedTask ? getTaskProgress(selectedTask) : 0);
  const selectedTaskIsComplete = selectedTask ? displayedProgress >= 100 || isCompletedTaskStatus(selectedTask.status) : false;
  const selectedTaskStatusText = selectedTask ? getTaskStatusLabel(selectedTask, displayedProgress) : '';

  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Task details</h1>
            <p className="text-sm text-slate-500">Review everything about this assignment and update progress from a dedicated page.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button size="sm" variant="outline" onClick={() => router.push(backUrl)}>Back to tasks</Button>
          </div>
        </div>

        <div className="overflow-hidden rounded-[32px] border border-slate-200 bg-white p-6 shadow-sm ring-1 ring-slate-200/60">
          <div className="space-y-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="min-w-0 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-2xl font-semibold text-slate-900 truncate">{selectedTask.title}</h2>
                  {selectedTaskStatusText === 'Completed' ? (
                    <span className="rounded-full bg-emerald-500 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-white shadow-sm">Completed</span>
                  ) : isExtensionRejected ? (
                    <span className="rounded-full bg-rose-500 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-white shadow-sm">Rejected</span>
                  ) : selectedTaskStatusText === 'Overdue' ? (
                    <span className="rounded-full bg-orange-400 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-white shadow-sm">Overdue</span>
                  ) : selectedTaskStatusText === 'Extension Requested' ? (
                    <span className="rounded-full bg-amber-500 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-white shadow-sm">Extension Requested</span>
                  ) : selectedTaskStatusText === 'In Progress' ? (
                    <span className="rounded-full bg-sky-500 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-white shadow-sm">In Progress</span>
                  ) : (
                    <span className="rounded-full bg-slate-400 px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] text-white shadow-sm">Pending</span>
                  )}
                </div>
                <p className="max-w-3xl text-sm leading-6 text-slate-600">{selectedTask.description}</p>
              </div>
              <div className="rounded-3xl bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                <div className="flex items-center gap-2">
                  <span>Due {selectedTask.dueDate ? new Date(selectedTask.dueDate).toLocaleDateString() : 'No due date'}</span>
                  {(() => {
                    const badge = selectedTask && !isCompletedTaskStatus(selectedTask.status) && shouldShowOverdueState(selectedTask) ? getOverdueBadge(selectedTask.dueDate) : null;
                    return badge ? (
                      <span className={`${badge.className} rounded-full px-2 py-1 text-xs font-semibold uppercase tracking-[0.2em]`}>{badge.text}</span>
                    ) : null;
                  })()}
                </div>
              </div>
            </div>

            {selectedTaskIsOverdue ? (
              <div className="rounded-3xl bg-rose-50 p-4 text-sm text-rose-900 ring-1 ring-rose-200">
                <p className="font-semibold">Overdue task</p>
                <p className="text-sm text-rose-700">This task is overdue and progress controls are frozen until a manager reviews the request.</p>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-3xl bg-slate-50 p-4 text-sm shadow-sm ring-1 ring-slate-200/50">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Assigned by</p>
                <p className="mt-2 font-semibold text-slate-900">{selectedTask.createdBy?.name ?? selectedTask.createdBy?.id ?? selectedTask.createdById ?? 'Manager'}</p>
              </div>
              <div className="rounded-3xl bg-slate-50 p-4 text-sm shadow-sm ring-1 ring-slate-200/50">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Completion</p>
                <p className="mt-2 font-semibold text-slate-900">{displayedProgress}%</p>
              </div>
              <div className="rounded-3xl bg-slate-50 p-4 text-sm shadow-sm ring-1 ring-slate-200/50">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Status</p>
                <p className="mt-2 text-slate-900">{selectedTaskStatusText}</p>
              </div>
            </div>

            <div className="rounded-[28px] bg-slate-50 p-5 ring-1 ring-slate-200/60">
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-700">Task progress</p>
                    <p className="text-sm text-slate-500">
                      {isExtensionRejected
                        ? selectedTaskIsOverdue
                          ? 'Extension request rejected. Task is overdue and progress is frozen until a manager reviews it.'
                          : 'Extension request rejected. Continue working until the original deadline.'
                        : isExtensionApproved
                        ? 'Extension request approved. Progress remains at the current percentage.'
                        : selectedTaskIsOverdue && !isCompletedTaskStatus(selectedTask.status)
                        ? 'This task is overdue. Progress is frozen at the current percentage until a manager reviews it.'
                        : selectedTask.status === 'EXTENSION_REQUESTED'
                        ? 'Extension request pending. Progress is frozen at the current percentage.'
                        : selectedTaskIsComplete
                        ? 'This task is complete. No further progress changes are allowed.'
                        : selectedTask.__started || selectedTask.status === 'IN_PROGRESS'
                        ? 'Drag the slider to update progress and save when ready.'
                        : "Click 'Start Task' to enable progress updates."}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-slate-900">{displayedProgress}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={currentProgress ?? displayedProgress}
                  onChange={(e) => {
                    if (selectedTask.status === 'EXTENSION_REQUESTED' || isExtensionRejectedAndOverdue || selectedTaskIsOverdue || isExtensionApproved || selectedTaskIsComplete) return;
                    updateTempProgress(Number(e.target.value));
                  }}
                  disabled={selectedTaskIsComplete || selectedTask.status !== 'IN_PROGRESS' || isExtensionRejectedAndOverdue || selectedTaskIsOverdue || isExtensionApproved}
                  className={`h-2 w-full appearance-none rounded-full bg-slate-200 accent-sky-500 ${(selectedTaskIsComplete || selectedTask.status !== 'IN_PROGRESS' || isExtensionRejected || selectedTaskIsOverdue || isExtensionApproved) ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                />
                <div className="text-xs text-slate-500">Range: 0% to 100%</div>
              </div>
            </div>

            <div className="border-t border-slate-200 pt-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <Button
                  size="sm"
                  className="h-12 w-full rounded-2xl text-sm font-semibold"
                  onClick={() => {
                    setTask((prev: Task | null) => prev ? { ...prev, status: 'IN_PROGRESS', __started: true } : prev);
                    updateStatus(selectedTask.id, 'IN_PROGRESS');
                  }}
                  disabled={selectedTask.__locked || selectedTask.__started || selectedTask.status === 'IN_PROGRESS' || isCompletedTaskStatus(selectedTask.status) || selectedTask.status === 'EXTENSION_REQUESTED' || isExtensionRejectedAndOverdue || selectedTaskIsOverdue}
                >
                  Start Task
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-12 w-full rounded-2xl text-sm font-semibold"
                  onClick={() => {
                    const cp = selectedTask.__tempProgress ?? selectedTask.__savedProgress ?? selectedTask.progress ?? getProgress(selectedTask) ?? 0;
                    setCurrentProgress(cp);
                    setExtendModal({ open: true, taskId: selectedTask.id, title: selectedTask.title, currentProgress: cp });
                  }}
                  disabled={selectedTask.__locked || selectedTask.status === 'EXTENSION_REQUESTED' || isExtensionRejectedAndOverdue || selectedTaskIsOverdue}
                >
                  Extend Request
                </Button>
              </div>
            </div>
          </div>
        </div>

        {extendModal.open ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4 py-6">
            <div className="absolute inset-0 bg-black opacity-50" onClick={() => setExtendModal({ open: false })} />
            <div className="relative z-10 w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl">
              <div className="mb-4 flex items-center justify-between gap-4">
                <h3 className="text-lg font-semibold">Extend Request for: {extendModal.title}</h3>
                <Button size="sm" variant="ghost" onClick={() => setExtendModal({ open: false })}>Close</Button>
              </div>
              <ExtendForm
                taskId={extendModal.taskId}
                onClose={() => setExtendModal({ open: false })}
                onFeedback={handleFeedback}
                currentProgress={extendModal.currentProgress ?? currentProgress}
                onRequested={(taskId, progress) => {
                  if (!taskId) return;
                  setTask((prev: Task | null) => {
                    if (!prev || prev.id !== taskId) return prev;
                    const saved = progress !== undefined ? progress : prev.__tempProgress ?? prev.__savedProgress ?? prev.progress ?? getProgress(prev) ?? 0;
                    return { ...prev, status: 'EXTENSION_REQUESTED', __savedProgress: saved, __tempProgress: undefined, __started: false };
                  });
                }}
              />
            </div>
          </div>
        ) : null}

        {feedback ? (
          <div className={`mt-6 rounded-[28px] border px-4 py-3 text-sm font-medium ${feedback.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
            {feedback.message}
          </div>
        ) : null}
      </div>
    </div>
  );
}
