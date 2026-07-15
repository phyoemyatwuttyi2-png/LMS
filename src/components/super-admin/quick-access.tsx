import Link from "next/link";
import { Building2, Users, FileText, BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const links = [
  { href: "/super-admin/employees", label: "Employee Profiles", icon: Users, desc: "Review staff profiles and history without direct staff management." },
  { href: "/super-admin/hr-admins", label: "HR Admins", icon: Users, desc: "Manage HR access and permissions." },
  { href: "/super-admin/departments", label: "Departments", icon: Building2, desc: "Define structure and department heads." },
  { href: "/super-admin/leave-policies", label: "Policies", icon: FileText, desc: "Control leave rules and approvals." },
  { href: "/super-admin/reports", label: "Reports & Analytics", icon: BarChart3, desc: "Review activity and export company insights." },
];

export function QuickAccessCards() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {links.map((item) => {
        const Icon = item.icon;
        return (
          <Link key={item.href} href={item.href}>
            <Card className="h-full overflow-hidden transition-transform hover:-translate-y-1">
              <CardHeader className="space-y-4 pb-2">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground shadow-sm">
                  <Icon className="h-5 w-5" />
                </div>
                <CardTitle className="text-base">{item.label}</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </CardContent>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}
