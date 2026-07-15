"use client";

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import ExtensionRequestModal from './extension-request-modal';

export function TaskListClient({ tasks: initialTasks }: { tasks: any[] }) {
  const [showModal, setShowModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [tasks, setTasks] = useState<any[]>(initialTasks || []);
  const [statusMessage, setStatusMessage] = useState<Record<string,string>>({});

  // poll for updates to provide near-real-time activity
  React.useEffect(() => {
    let mounted = true;
    const fetchTasks = async () => {
      try {
        const res = await fetch('/api/tasks/list');
        const j = await res.json();
        if (j?.success && mounted) setTasks(j.data || []);
      } catch (e) { console.error(e); }
    };
    const iv = setInterval(fetchTasks, 8000);
    // initial background refresh
    fetchTasks();
    return () => { mounted = false; clearInterval(iv); };
  }, []);

  const updateStatus = async (id: string, status: string) => {
    try {
      const res = await fetch(`/api/tasks/${id}/update`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
      const j = await res.json();
      if (j?.success) {
        // show friendly status message for starts
        if (status === 'IN_PROGRESS') {
          setStatusMessage(s => ({ ...s, [id]: 'Project started — In progress' }));
          setTimeout(() => setStatusMessage(s => { const n = { ...s }; delete n[id]; return n; }), 5000);
        }
        // update single task in place
        if (j.data) setTasks(prev => prev.map(t => t.id === id ? j.data : t));
        else {
          const list = await (await fetch('/api/tasks/list')).json();
          if (list?.success) setTasks(list.data || []);
        }
      } else alert('Update failed');
    } catch (err) { console.error(err); alert('Failed'); }
  };

  return (
    <div className="space-y-4">
      {tasks.map(t => (
        <div key={t.id} className="p-4 border rounded">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-3">
                <div className="font-semibold">{t.title}</div>
                {/* overdue/status indicator */}
                {(() => {
                  const now = new Date();
                  const due = t.dueDate ? new Date(t.dueDate) : null;
                  let badgeColor = "bg-transparent";
                  let badgeText = null;
                  if (t.status === "COMPLETED") {
                    badgeColor = "bg-green-500";
                    badgeText = "Completed";
                  } else if (due) {
                    const dueDateOnly = new Date(due.getFullYear(), due.getMonth(), due.getDate());
                    const todayDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                    const diffDays = Math.floor((todayDateOnly.getTime() - dueDateOnly.getTime()) / (1000 * 60 * 60 * 24));
                    const overdue = diffDays > 0 ? diffDays : 0;
                    if (overdue >= 3) {
                      badgeColor = "bg-red-500";
                      badgeText = `${overdue}d overdue`;
                    } else if (overdue === 2) {
                      badgeColor = "bg-orange-400 text-white";
                      badgeText = `${overdue}d overdue`;
                    } else if (overdue === 1) {
                      badgeColor = "bg-yellow-300 text-slate-900";
                      badgeText = `${overdue}d overdue`;
                    }
                  }
                  return badgeText ? (
                    <span className={`${badgeColor} text-xs px-2 py-1 rounded-full`}>{badgeText}</span>
                  ) : null;
                })()}
              </div>
              <div className="text-sm text-muted-foreground">Due: {t.dueDate ? new Date(t.dueDate).toLocaleDateString() : '—'}</div>
              {statusMessage[t.id] ? <div className="mt-2 text-sm text-primary">{statusMessage[t.id]}</div> : null}
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => updateStatus(t.id, 'IN_PROGRESS')}>Start</Button>
              <Button size="sm" variant="success" onClick={() => updateStatus(t.id, 'COMPLETED')}>Complete</Button>
                <Button size="sm" variant="secondary" onClick={() => {
                  const cp = t.__tempProgress ?? t.__savedProgress ?? t.progress ?? 0;
                  setSelectedTask({ ...t, __tempProgress: cp });
                  setShowModal(true);
                }}>Request Extension</Button>
            </div>
          </div>
          <div className="mt-2 text-sm">{t.description}</div>
          <div className="mt-3">
            <div className="flex items-center justify-between">
              <div className="text-sm text-muted-foreground">Activity</div>
              <button className="text-sm text-primary" onClick={() => setExpanded(s => ({ ...s, [t.id]: !s[t.id] }))}>{expanded[t.id] ? 'Hide' : 'View'}</button>
            </div>
            {expanded[t.id] ? (
              <div className="mt-2 space-y-2">
                {(t.history || []).map((h: any) => {
                  // map action to friendly text/icon
                  let icon = '🔄';
                  let title = h.action || 'Updated';
                  let details = h.details || '';
                  if (h.action === 'EXTENSION_REQUESTED') { icon = '🔁'; title = 'Extension Requested'; }
                  if (h.action === 'EXTENSION_APPROVED') { icon = '✅'; title = 'Task Approved by Manager'; }
                  if (h.action === 'EXTENSION_REJECTED') { icon = '❌'; title = 'Task Rejected by Manager'; }
                  if (h.action === 'CREATED') { icon = '🆕'; title = 'Task Created'; }
                  if (h.action === 'UPDATED') { icon = 'ℹ️'; title = 'Task Updated'; }
                  if (h.action === 'REPLIED') { icon = '💬'; title = 'Manager Replied to Your Task'; }
                  if (h.action === 'STARTED') { icon = '▶️'; title = 'Task Started'; details = details || 'Project started and in progress'; }
                  if (h.action === 'COMPLETED') { icon = '🏁'; title = 'Task Completed'; }
                  if (h.action === 'STATUS_UPDATED') { icon = '⚠️'; title = 'Task Status Updated'; }
                  // try parse details
                  let extra = '';
                  try { const p = JSON.parse(h.details || ''); if (p && p.requestedDueDate) extra = `Requested: ${p.requestedDueDate}${p.reason? ' — '+p.reason : ''}`; } catch (e) { extra = h.details; }
                  return (
                    <div key={h.id} className="p-2 border rounded bg-slate-50">
                      <div className="flex items-start gap-3">
                        <div className="text-lg leading-none">{icon}</div>
                        <div className="flex-1">
                          <div className="text-sm font-medium">{title} <span className="text-xs text-muted-foreground">by {h.actor?.name || h.actorId || 'Manager'}</span></div>
                          <div className="text-xs text-slate-600 mt-1">{extra || details}</div>
                        </div>
                        <div className="text-xs text-muted-foreground">{new Date(h.createdAt).toLocaleString()}</div>
                      </div>
                    </div>
                  );
                })}
                {(t.history || []).length === 0 ? <div className="text-sm text-muted-foreground">No activity yet</div> : null}
              </div>
            ) : null}
          </div>
        </div>
      ))}
      {showModal && selectedTask ? <ExtensionRequestModal task={selectedTask} onClose={() => setShowModal(false)} onSubmitted={(updatedTask: any) => {
        if (updatedTask && updatedTask.id) {
          setTasks(prev => prev.map(t => t.id === updatedTask.id ? ({ ...t, ...updatedTask }) : t));
        } else {
          // fallback: refresh list
          (async () => { const list = await (await fetch('/api/tasks/list')).json(); if (list?.success) setTasks(list.data || []); })();
        }
        setShowModal(false);
      }} /> : null}
    </div>
  );
}

export default TaskListClient;
