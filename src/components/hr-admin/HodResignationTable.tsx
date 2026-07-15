"use client";

import ResignationActions from "./ResignationActions";
import { formatDate } from "@/lib/utils";

type HodResignation = {
  id: string;
  user: { id: string; name: string; email: string } | null;
  resignationDate: string;
  reason: string | null;
  status: string | null;
};

export default function HodResignationTable({ resignations }: { resignations: HodResignation[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50">
          <tr className="text-left">
            <th className="p-3 font-medium">Employee Name</th>
            <th className="p-3 font-medium">Employee Email</th>
            <th className="p-3 font-medium">Resignation Date</th>
            <th className="p-3 font-medium">Reason</th>
            <th className="p-3 font-medium">Status</th>
            <th className="p-3 font-medium">Action</th>
          </tr>
        </thead>
        <tbody>
          {resignations.length === 0 ? (
            <tr>
              <td colSpan={6} className="py-12 text-center text-muted-foreground">
                No HR admin resignation requests found.
              </td>
            </tr>
          ) : (
            resignations.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-3 font-medium">{r.user?.name ?? "Unknown"}</td>
                <td className="p-3">{r.user?.email ?? "—"}</td>
                <td className="p-3">{formatDate(r.resignationDate)}</td>
                <td className="p-3 text-muted-foreground max-w-xs truncate">{r.reason ?? "—"}</td>
                <td className="p-3">{r.status ?? "Pending"}</td>
                <td className="p-3">
                  <ResignationActions id={r.id} status={r.status} />
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
