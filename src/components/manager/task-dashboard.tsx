"use client";

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import TaskProgressModal from './task-progress-modal';
import { isCompletedTaskStatus, shouldShowOverdueState } from '@/lib/task-status';

export default function TaskDashboard() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [filter, setFilter] = useState({ staff: '', status: '', start: '', end: '' });
  const [selectedTask, setSelectedTask] = useState<any | null>(null);

  const fetchTasks = async () => {
    try {
      const res = await fetch('/api/tasks/list?for=created');
      const j = await res.json();
      if (j?.success) setTasks(j.data || []);
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    fetchTasks();
    const iv = setInterval(fetchTasks, 10000);
    return () => clearInterval(iv);
  }, []);

  const filtered = tasks.filter(t => {
    if (filter.staff && !(t.assignees || []).some((a: any) => a.userId === filter.staff)) return false;
    if (filter.status) {
      if (filter.status === 'APPROVED') {
        const decision = (t.history || []).find((h: any) => h.action === 'EXTENSION_APPROVED');
        if (!decision) return false;
      } else if (t.status !== filter.status) return false;
    }
    if (filter.start && new Date(t.createdAt) < new Date(filter.start)) return false;
    if (filter.end && new Date(t.createdAt) > new Date(filter.end)) return false;
    return true;
  });

  const formatDate = (d: any) => {
    if (!d) return '—';
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return '—';
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    const yyyy = dt.getFullYear();
    return `${mm}/${dd}/${yyyy}`;
  };

  const getAssignedStaff = (task: any) => {
    const names = (task.assignees || []).map((a: any) => a.user?.name || a.userId).filter(Boolean);
    return names.length ? names.join(', ') : 'Unassigned';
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

  const isTaskOverdue = (task: any) => {
    return shouldShowOverdueState(task);
  };

  const getStatusBadge = (task: any) => {
    const decision = (task.history || []).find((h: any) => h.action === 'EXTENSION_APPROVED' || h.action === 'EXTENSION_REJECTED');
    if (decision) {
      const approved = decision.action === 'EXTENSION_APPROVED';
      return {
        label: approved ? 'Approved' : 'Rejected',
        className: approved ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-rose-100 text-rose-800 border border-rose-200',
      };
    }

    if (isTaskOverdue(task)) {
      return { label: 'Overdue', className: 'bg-orange-100 text-orange-900 border border-orange-200' };
    }

    switch (task.status) {
      case 'OPEN':
        return { label: 'Open', className: 'bg-slate-100 text-slate-700' };
      case 'IN_PROGRESS':
        return { label: 'In Progress', className: 'bg-sky-100 text-sky-800' };
      case 'COMPLETED':
        return { label: 'Completed', className: 'bg-emerald-100 text-emerald-800' };
      case 'EXTENSION_REQUESTED':
        return { label: 'Extension Requested', className: 'bg-amber-100 text-amber-800' };
      default:
        return { label: String(task.status || 'Unknown'), className: 'bg-slate-100 text-slate-700' };
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold text-slate-900">Assigned Tasks</h2>
          <p className="mt-1 text-sm text-slate-600">A simple task assignment view for your team, with quick access to status and requests.</p>
        </div>

        <div className="grid w-full gap-2 sm:grid-cols-4 md:w-auto">
          <input
            placeholder="Filter by staff ID"
            className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-100"
            value={filter.staff}
            onChange={e => setFilter(f => ({ ...f, staff: e.target.value }))}
          />
          <select
            className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-100"
            value={filter.status}
            onChange={e => setFilter(f => ({ ...f, status: e.target.value }))}
          >
            <option value="">All statuses</option>
            <option value="OPEN">Open</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="APPROVED">Approved</option>
            <option value="COMPLETED">Completed</option>
            <option value="EXTENSION_REQUESTED">Extension Requested</option>
          </select>
          <input
            type="date"
            className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-100"
            value={filter.start}
            onChange={e => setFilter(f => ({ ...f, start: e.target.value }))}
          />
          <input
            type="date"
            className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-sky-300 focus:outline-none focus:ring-2 focus:ring-sky-100"
            value={filter.end}
            onChange={e => setFilter(f => ({ ...f, end: e.target.value }))}
          />
        </div>
      </div>

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-slate-50 px-5 py-8 text-sm text-slate-600">
            No tasks match the current filters.
          </div>
        ) : null}

        <div className="hidden sm:block overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-[0.2em] text-slate-500">
              <tr>
                <th className="px-4 py-3">Task</th>
                <th className="px-4 py-3">Assigned Staff</th>
                <th className="px-4 py-3 text-center">Start Date</th>
                <th className="px-4 py-3 text-center">End Date</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((t) => {
                const status = getStatusBadge(t);
                return (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-4 py-4 align-top">
                      <div className="font-medium text-slate-900 truncate" title={t.title}>{t.title || 'Untitled task'}</div>
                      {t.description ? (
                        <div className="mt-1 text-sm leading-6 text-slate-600 line-clamp-2" title={String(t.description)}>{String(t.description)}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="text-sm text-slate-700 truncate" title={getAssignedStaff(t)}>{getAssignedStaff(t)}</div>
                    </td>
                    <td className="px-4 py-4 text-center align-top text-sm text-slate-700">
                      {formatDate(t.startDate)}
                    </td>
                    <td className="px-4 py-4 text-center align-top text-sm text-slate-700">
                      {formatDate(t.endDate)}
                    </td>
                    <td className="px-4 py-4 text-center align-top">
                      <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}>{status.label}</span>
                    </td>
                    <td className="px-4 py-4 align-top">
                      <div className="flex justify-end">
                        <Button size="sm" onClick={() => setSelectedTask(t)}>Review</Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="sm:hidden space-y-4">
          {filtered.map((t) => {
            const status = getStatusBadge(t);
            return (
              <div key={t.id} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">Task</div>
                    <div className="mt-2 text-base font-semibold text-slate-900 truncate" title={t.title}>{t.title || 'Untitled task'}</div>
                  </div>
                  <Button size="sm" onClick={() => setSelectedTask(t)}>Review</Button>
                </div>

                {t.description ? (
                  <p className="mt-3 text-sm leading-6 text-slate-600">{String(t.description)}</p>
                ) : null}

                <div className="mt-4 grid gap-2 text-sm text-slate-600">
                  <div>
                    <span className="font-medium text-slate-800">Assigned Staff:</span> {getAssignedStaff(t)}
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">Start Date:</span> {formatDate(t.startDate)}
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">End Date:</span> {formatDate(t.endDate)}
                  </div>
                  <div>
                    <span className="font-medium text-slate-800">Status:</span>{' '}
                    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}>{status.label}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selectedTask ? <TaskProgressModal task={selectedTask} onClose={() => setSelectedTask(null)} onUpdated={fetchTasks} /> : null}
    </div>
  );
}
