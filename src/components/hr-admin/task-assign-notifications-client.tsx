"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface TaskAssignNotificationsClientProps {
  detailPathBase?: string;
}

const TASK_ASSIGN_NOTIFICATION_KEYWORDS = [
  "task assigned to staff",
  "new task assigned",
  "assigned to task",
  "task started",
  "task completed",
  "extension requested",
  "task extension requested",
  "extension approved",
  "extension rejected",
  "task progress updated",
  "overdue",
];

export function TaskAssignNotificationsClient({ detailPathBase = "/hr-admin/task-assign" }: TaskAssignNotificationsClientProps) {
  const [items, setItems] = useState<any[]>([]);
  const router = useRouter();

  const refreshList = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications/list");
      const json = await res.json();
      if (!json?.success) return;
      const filtered = (json.data || []).filter((notification: any) => {
        const title = String(notification.title || "").toLowerCase();
        const message = String(notification.message || "").toLowerCase();
        return TASK_ASSIGN_NOTIFICATION_KEYWORDS.some(
          (keyword) => title.includes(keyword) || message.includes(keyword),
        );
      });
      setItems(filtered);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const markAsRead = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/notifications/${id}`, { method: "POST" });
      if (!res.ok) return;
      setItems((current) => current.map((notification) => (notification.id === id ? { ...notification, isRead: true } : notification)));
    } catch (err) {
      console.error(err);
    }
  }, []);

  const openNotification = useCallback(async (notification: any) => {
    await markAsRead(notification.id);
    const destination = notification.link ? String(notification.link) : `${detailPathBase}/${notification.id}`;
    router.push(destination);
  }, [detailPathBase, markAsRead, router]);

  useEffect(() => {
    refreshList();
    const interval = setInterval(refreshList, 10000);
    return () => clearInterval(interval);
  }, [refreshList]);

  return (
    <div className="space-y-2">
      {items.length === 0 ? <div className="text-sm text-muted-foreground">No task assignment notifications</div> : null}
      {items.map((n) => (
        <div
          key={n.id}
          className={`block p-3 rounded-lg border ${n.isRead ? 'bg-card text-foreground border-slate-200' : 'bg-primary/10 text-foreground border-primary'}`}
        >
          <div className="flex justify-between items-start gap-4">
            <div>
              <div className="text-sm font-semibold">{n.title}</div>
              <div className="text-xs text-muted-foreground mt-1">{String(n.message).slice(0, 120)}{String(n.message).length > 120 ? '...' : ''}</div>
            </div>
            <div className="text-xs text-muted-foreground whitespace-nowrap">{new Date(n.createdAt).toLocaleString()}</div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 items-center">
            {!n.isRead ? (
              <button
                type="button"
                className="text-sm text-slate-600 underline"
                onClick={() => markAsRead(n.id)}
              >
                Mark as read
              </button>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

export default TaskAssignNotificationsClient;
