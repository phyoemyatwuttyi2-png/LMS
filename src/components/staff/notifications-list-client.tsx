"use client";

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface NotificationsListClientProps {
  detailPathBase?: string;
}

export function NotificationsListClient({ detailPathBase = '/staff/notifications' }: NotificationsListClientProps) {
  const [items, setItems] = useState<any[]>([]);
  const router = useRouter();

  const refreshList = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications/list');
      const j = await res.json();
      if (j?.success) setItems(j.data || []);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const dispatchNotificationUpdate = () => {
    window.dispatchEvent(new Event('notification-updated'));
  };

  const markAsRead = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/notifications/${id}`, { method: 'POST' });
      if (!res.ok) return;
      setItems((current) => current.map((notification) => (notification.id === id ? { ...notification, isRead: true } : notification)));
      dispatchNotificationUpdate();
    } catch (e) {
      console.error(e);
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
      {items.length === 0 ? <div className="text-sm text-muted-foreground">No notifications</div> : null}
      {items.map((n) => (
        <div
          key={n.id}
          className={`block p-3 rounded-lg border ${n.isRead ? 'bg-card text-foreground border-slate-200' : 'bg-primary/10 text-foreground border-primary'}`}
        >
          <div className="flex justify-between items-start gap-4">
            <div>
              <div className="text-sm font-semibold">{n.title}</div>
              <div className="text-xs text-muted-foreground mt-1">{n.message.slice(0, 120)}{n.message.length > 120 ? '...' : ''}</div>
            </div>
            <div className="text-xs text-muted-foreground whitespace-nowrap">{new Date(n.createdAt).toLocaleString()}</div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 items-center">
            <button
              type="button"
              className="text-sm text-primary underline"
              onClick={() => openNotification(n)}
            >
              Open
            </button>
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

export default NotificationsListClient;
