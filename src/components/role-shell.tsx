"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Menu, X, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/ui/brand-mark";
import { NotificationButton } from "@/components/notification-button";
import ProfileMenu from "@/components/profile-menu";

interface NavItem {
  href: string;
  label: string;
  children?: NavItem[];
}

interface RoleShellProps {
  userName: string;
  roleLabel: string;
  navItems: NavItem[];
  notificationHref?: string;
  overtimeHref?: string;
  children: React.ReactNode;
}

export function RoleShell({ userName, roleLabel, navItems, notificationHref, overtimeHref, children }: RoleShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  const router = useRouter();

  const showOvertime = Boolean(
    overtimeHref && !((pathname ?? "").startsWith("/manager") || /manager/i.test(roleLabel))
  );

  const handleSignOut = async () => {
    // Delegate sign-out to NextAuth and redirect to the login form.
    try { await signOut({ callbackUrl: '/login' }); } catch {}
  };

  return (
    <div className="min-h-screen bg-background lg:pl-[260px]">
      <button
        type="button"
        className="fixed left-4 top-4 z-50 flex h-10 w-10 items-center justify-center rounded-2xl bg-card text-foreground shadow-sm lg:hidden"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="Toggle menu"
        aria-controls="role-shell-sidebar"
        aria-expanded={mobileOpen}
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        id="role-shell-sidebar"
        role="navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[260px] flex-col overflow-y-auto bg-card text-card-foreground shadow-xl transition-transform lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-full flex-col px-5 py-6">
          <div className="mb-6 flex flex-col gap-4">
            <div>
              <BrandMark className="mb-6" />
              <p className="text-sm font-semibold text-foreground">{roleLabel}</p>
              <p className="mt-1 text-xs uppercase tracking-[0.3em] text-muted-foreground">{userName}</p>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const currentPath = pathname ?? "";
              const isActive = currentPath === item.href || currentPath.startsWith(item.href + "/");
              if (!item.children || item.children.length === 0) {
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "block rounded-3xl px-4 py-3 text-sm font-medium transition",
                      isActive
                        ? "bg-secondary text-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    )}
                    onClick={() => setMobileOpen(false)}
                  >
                    {item.label}
                  </Link>
                );
              }

              // render parent with collapsible children
              const anyChildActive = item.children.some((c) => currentPath === c.href || currentPath.startsWith(c.href + "/"));
              const open = expanded === item.href || anyChildActive;
              return (
                <div key={item.href}>
                  <button
                    type="button"
                    onClick={() => setExpanded(open ? null : item.href)}
                    className={cn(
                      "w-full flex items-center justify-between rounded-3xl px-4 py-3 text-sm font-medium transition",
                      isActive || anyChildActive
                        ? "bg-secondary text-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                    )}
                  >
                    <span>{item.label}</span>
                    <span className="text-xs text-muted-foreground">{open ? "▾" : "▸"}</span>
                  </button>
                  {open && (
                    <div className="mt-2 space-y-1 pl-4">
                      {item.children.map((child) => (
                        <Link
                          key={child.href}
                          href={child.href}
                          className={cn(
                            "block rounded-2xl px-3 py-2 text-sm transition",
                            currentPath === child.href || currentPath.startsWith(child.href + "/")
                              ? "bg-secondary text-foreground"
                              : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                          )}
                          onClick={() => setMobileOpen(false)}
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Footer actions removed: role label and large logout button intentionally omitted to simplify sidebar */}
        </div>
      </aside>

      <main className="min-h-screen p-4 pt-20 lg:p-8 lg:pt-8">
        <div className="mb-6 flex justify-end gap-3 items-center">
          {notificationHref ? <NotificationButton href={notificationHref} /> : null}
          <div>
            <ProfileMenu userName={userName} roleLabel={roleLabel} />
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
