"use client";

import { useEffect } from "react";

export default function PerfMonitorClient() {
  useEffect(() => {
    const orig = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (type: string, listener: any, options?: any) {
      if (typeof listener !== "function") return orig.call(this, type, listener, options);
      if (type === "click" || type === "submit" || type === "change") {
        const wrapped = function (this: any, event: Event) {
          const t0 = performance.now();
          try {
            return listener.apply(this, arguments as any);
          } finally {
            const t1 = performance.now();
            const dur = t1 - t0;
            if (dur > 50) {
              // eslint-disable-next-line no-console
              console.warn(`Slow handler (${dur.toFixed(1)}ms) for ${type}`, { target: event.target, listener });
            }
          }
        };
        return orig.call(this, type, wrapped, options);
      }
      return orig.call(this, type, listener, options);
    };

    return () => {
      EventTarget.prototype.addEventListener = orig;
    };
  }, []);

  return null;
}
