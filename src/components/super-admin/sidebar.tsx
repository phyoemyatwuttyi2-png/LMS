"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  Users,
  FileText,
  ScrollText,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { BrandMark } from "@/components/ui/brand-mark";

const navItems = [
  { href: "/super-admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/super-admin/departments", label: "Departments", icon: Building2 },
  { href: "/super-admin/employees", label: "Employee Profiles", icon: Users },
  { href: "/super-admin/hr-admins", label: "HR Admins", icon: Users },
  { href: "/super-admin/leave-policies", label: "Leave Policies", icon: FileText },
  { href: "/super-admin/resign", label: "Resign", icon: ScrollText },

  // Consolidated Manager approvals
  { href: "/super-admin/manager", label: "Manager Approvals", icon: ScrollText },
  { href: "/super-admin/audit-logs", label: "Audit Logs", icon: ScrollText },
];


export function SuperAdminSidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const NavContent = () => (
    <>
      <div className="px-5 py-6 bg-card">
        <BrandMark />
      </div>
      <div className="px-5 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary/10 text-secondary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-foreground">Super Admin</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 p-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const currentPath = pathname ?? "";
          const active = currentPath === item.href || currentPath.startsWith(item.href + "/");

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                active ? "bg-secondary text-secondary-foreground shadow-sm" : "text-muted-foreground hover:bg-secondary/10 hover:text-secondary-foreground"
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active && "text-secondary-foreground")} />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </>
  );

  return (
    <>
      <button
        type="button"
        className="fixed left-4 top-4 z-50 flex h-10 w-10 items-center justify-center rounded-xl bg-card text-card-foreground shadow-lg lg:hidden"
        onClick={() => setMobileOpen(!mobileOpen)}
        aria-label="Toggle menu"
        aria-controls="super-admin-sidebar"
        aria-expanded={mobileOpen}
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-card/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden
        />
      )}

      <aside
        id="super-admin-sidebar"
        role="navigation"
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col bg-card text-card-foreground shadow-xl transition-transform lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <NavContent />
      </aside>
    </>
  );
}
