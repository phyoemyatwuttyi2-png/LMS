import { prisma } from "@/lib/prisma";
import { format } from "date-fns";
import Link from "next/link";

export default async function ManagerReportList({ managerId }: { managerId: string | undefined }) {
  if (!managerId) return null;
  const reports = await prisma.reportSubmission.findMany({ where: { userId: managerId }, orderBy: { createdAt: "desc" } });
  const reportsAny = reports as any[];

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-left text-sm text-foreground">
        <thead className="bg-secondary text-secondary-foreground">
          <tr>
            <th className="px-4 py-3">Title</th>
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3">Period</th>
            <th className="px-4 py-3">Submitted</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Actions</th>
          </tr>
        </thead>
        <tbody>
          {reportsAny.map((r: any) => (
            <tr key={r.id} className="border-t border-border last:border-b">
              <td className="px-4 py-3 font-medium">{r.title}</td>
              <td className="px-4 py-3 uppercase text-secondary-foreground">{r.reportType}</td>
              <td className="px-4 py-3">{r.reportingPeriodLabel || "-"}</td>
              <td className="px-4 py-3">{format(new Date(r.createdAt), "yyyy-MM-dd")}</td>
              <td className="px-4 py-3">{r.status}</td>
              <td className="px-4 py-3">
                <div className="flex gap-2">
                  <Link href={`/manager/reports/${r.id}`} className="text-sm font-medium text-primary">View</Link>
                  {r.status === "DRAFT" && <Link href={`/manager/reports/${r.id}/edit`} className="text-sm font-medium text-muted-foreground">Edit</Link>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
