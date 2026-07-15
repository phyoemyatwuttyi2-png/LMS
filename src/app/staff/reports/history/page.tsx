import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/super-admin/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { ArrowLeft, FileText } from "lucide-react";

export const metadata = {
  title: "Report History | Skylark LMS",
};

export default async function StaffReportHistoryPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== "EMPLOYEE") redirect("/login");

  const reports = await prisma.reportSubmission.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      {/* Back button */}
      <Link
        href="/staff/reports"
        className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary hover:bg-primary/5 hover:text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Report Center
      </Link>

      <PageHeader
        title="Report History"
        description="All your submitted reports — track status and manager responses in one place."
      />

      <Card className="overflow-hidden shadow-md">
        <CardHeader className="border-b border-border/60 bg-card">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-semibold">Submitted Reports</CardTitle>
            <span className="text-sm text-muted-foreground">
              {reports.length} report{reports.length !== 1 ? "s" : ""} total
            </span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {reports.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-sm text-muted-foreground">
              <FileText className="h-10 w-10 opacity-30" />
              <p>No reports submitted yet.</p>
              <Link
                href="/staff/reports"
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90"
              >
                Submit your first report
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/60 bg-muted/40">
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Title</th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Type</th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Description</th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Submitted</th>
                    <th className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((report, idx) => (
                    <tr
                      key={report.id}
                      className={`border-b border-border/40 transition-colors hover:bg-primary/5 ${
                        idx % 2 === 0 ? "bg-background" : "bg-muted/20"
                      }`}
                    >
                      <td className="px-5 py-3.5 font-semibold text-foreground whitespace-nowrap">
                        {report.title}
                      </td>
                      <td className="px-5 py-3.5 text-foreground/80 whitespace-nowrap">
                        {report.reportType}
                      </td>
                      <td className="max-w-[220px] px-5 py-3.5 text-foreground/70">
                        <span className="block truncate" title={report.description ?? "—"}>
                          {report.description ?? "—"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-foreground/70 whitespace-nowrap">
                        {formatDate(report.createdAt)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <Badge
                          variant={
                            report.status === "APPROVED"
                              ? "success"
                              : report.status === "SUBMITTED"
                              ? "warning"
                              : "danger"
                          }
                        >
                          {report.status === "SUBMITTED"
                            ? "Pending"
                            : report.status === "APPROVED"
                            ? "Approved"
                            : report.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
