import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/super-admin/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { History } from "lucide-react";
import StaffReportForm from "./StaffReportForm";

export const metadata = {
  title: "Staff Reports | Skylark LMS",
};

export default async function StaffReportsPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== "EMPLOYEE") return null;

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return null;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Report Center"
        description="Send reports directly to your manager or HR and review your history in one place."
      />

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Submit report</CardTitle>
            <Link
              href="/staff/reports/history"
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary hover:bg-primary/5 hover:text-primary"
            >
              <History className="h-4 w-4" />
              View Report History
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <StaffReportForm
            currentUser={{
              name: user.name || "",
              employeeId: user.employeeId,
              departmentName: user.departmentName || undefined,
              position: user.position || undefined,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
