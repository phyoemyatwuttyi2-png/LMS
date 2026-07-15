"use client";

import { useEffect } from "react";

export function NotificationUpdatedSync() {
  useEffect(() => {
    window.dispatchEvent(new Event("notification-updated"));
  }, []);

  return null;
}
