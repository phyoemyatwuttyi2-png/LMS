"use client";

import Link from "next/link";
import { Clock } from "lucide-react";

export function OvertimeButton({ href, label = "Overtime" }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      className="group relative inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-card p-2 text-foreground shadow-sm transition-transform duration-150 ease-out hover:-translate-y-0.5 hover:bg-secondary active:scale-95 active:opacity-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 motion-reduce:transition-none"
      aria-label={label}
    >
      <span className="absolute inset-0 rounded-2xl bg-gradient-to-br from-slate-100 via-white to-slate-100 opacity-70 transition-opacity duration-150 group-hover:opacity-100 z-0" />
      <Clock className="relative z-10 h-5 w-5 text-slate-800 transition-transform duration-150 ease-out group-active:scale-90" />
    </Link>
  );
}
