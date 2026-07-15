"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";

function initials(name?: string) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function roleToPrefix(roleLabel?: string) {
  if (!roleLabel) return "staff";
  const s = roleLabel.toLowerCase();
  if (s.includes("super")) return "super-admin";
  if (s.includes("hr")) return "hr-admin";
  if (s.includes("manager")) return "manager";
  if (s.includes("staff") || s.includes("employee")) return "staff";
  return "staff";
}

export function ProfileMenu({ userName, roleLabel }: { userName?: string | null; roleLabel?: string | null }) {
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState<any | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const router = useRouter();

  useEffect(() => {
    let mounted = true;
    fetch("/api/users/me")
      .then((r) => r.json())
      .then((j) => {
        if (!mounted) return;
        if (j?.success) setProfile(j.data);
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (!open) return;
      if (!rootRef.current) return;
      if (!rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const prefix = roleToPrefix(roleLabel || undefined);
  const profileHref = `/${prefix}/profile`;
  const editHref = `${profileHref}`;
  const changePwdHref = `/change-password`;

  const doSignOut = async () => {
    // Use NextAuth signOut with callbackUrl to ensure the server
    // performs a proper sign-out and redirects to the login form.
    try {
      await signOut({ callbackUrl: '/login' });
    } catch {}
  };

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        onClick={() => setOpen(!open)}
        aria-label="Account"
        className="group relative inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-white p-0 text-foreground shadow-sm transition-transform duration-150 hover:scale-105 focus:outline-none focus:ring-2 focus:ring-primary"
      >
        <span className="absolute -inset-px rounded-full bg-gradient-to-br from-white to-slate-100 opacity-60 transition group-hover:opacity-100 z-0" />
        <div className="relative z-10 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground font-semibold">
          {profile?.profilePhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.profilePhoto} alt={profile?.name ?? 'Profile'} className="h-10 w-10 rounded-full object-cover" />
          ) : (
            <div className="text-sm">{initials(userName ?? profile?.name)}</div>
          )}
        </div>
      </button>

      {open && (
        <div className="absolute right-0 mt-3 w-80 rounded-xl border bg-card p-3 shadow-lg z-50 animate-fade-in">
          <div className="flex items-center gap-3 p-2">
            <div className="h-12 w-12 flex-shrink-0 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center font-bold text-lg overflow-hidden">
              {profile?.profilePhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.profilePhoto} alt={profile?.name ?? 'Profile'} className="h-full w-full object-cover" />
              ) : (
                initials(userName ?? profile?.name)
              )}
            </div>
            <div>
              <div className="text-sm font-semibold">{profile?.name ?? userName ?? 'Unknown'}</div>
              <div className="text-xs text-muted-foreground">{profile?.employeeId ? `Employee ID: ${profile.employeeId}` : profile?.departmentName ?? roleLabel}</div>
            </div>
          </div>

          <div className="mt-3 border-t pt-2">
            <Link href={profileHref} onClick={() => setOpen(false)} className="block px-2 py-2 text-sm hover:bg-secondary rounded">View Profile</Link>
            <Link href={changePwdHref} onClick={() => setOpen(false)} className="block px-2 py-2 text-sm hover:bg-secondary rounded">Change Password</Link>
          </div>

          <div className="mt-3 border-t pt-2">
            <button onClick={doSignOut} className="w-full text-left px-2 py-2 text-sm text-destructive hover:bg-destructive/10 rounded">Logout</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default ProfileMenu;
