"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";

export function NotificationButton({ href, label = "Notifications" }: { href: string; label?: string }) {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let mounted = true;

    const refreshUnreadCount = async () => {
      try {
        const response = await fetch("/api/notifications/unread-count");
        const payload = await response.json();
        if (!mounted) return;
        setUnreadCount(typeof payload?.unreadCount === "number" ? payload.unreadCount : 0);
      } catch {
        if (!mounted) return;
        setUnreadCount(0);
      }
    };

    refreshUnreadCount();
    window.addEventListener("notification-updated", refreshUnreadCount);

    return () => {
      mounted = false;
      window.removeEventListener("notification-updated", refreshUnreadCount);
    };
  }, []);

  return (
    <Link
      href={href}
      className="group relative inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-card p-2 text-foreground shadow-sm transition hover:-translate-y-0.5 hover:bg-secondary"
      aria-label={label}
    >
      <span className="absolute inset-0 rounded-2xl bg-gradient-to-br from-slate-100 via-white to-slate-100 opacity-70 transition group-hover:opacity-100 z-0" />
      <Bell className="relative z-10 h-5 w-5 text-slate-800" />
      {unreadCount > 0 ? (
        <span className="absolute -right-1 -top-1 z-20 flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-primary text-primary-foreground px-1.5 text-[11px] font-semibold shadow-sm">
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      ) : (
        <span className="absolute -right-1 -top-1 z-20 inline-flex h-2.5 w-2.5 rounded-full bg-muted" />
      )}
    </Link>
  );
}
