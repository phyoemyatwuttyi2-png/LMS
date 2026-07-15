"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Download } from "lucide-react";
import { Button } from "@/components/ui/button";

type Entry = {
  id: string;
  userId: string;
  reason: string | null;
  attachmentPath?: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string;
    employeeId: string;
    email: string;
    departmentName?: string | null;
    position?: string | null;
    status?: string | null;
  } | null;
};

export function BlacklistManager({ initialEntries }: { initialEntries: Entry[] }) {
  const [pending, startTransition] = useTransition();
  const [exporting, setExporting] = useState(false);
  const router = useRouter();

  async function handleRemove(userId: string) {
    startTransition(async () => {
      try {
        await fetch("/api/hr-admin/blacklist/remove", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId }) });
        router.refresh();
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error(err);
      }
    });
  }

  async function exportToExcel() {
    setExporting(true);
    try {
      const rows = entries.map((e) => ({
        EmployeeID: e.user?.employeeId ?? "",
        Name: e.user?.name ?? "",
        Email: e.user?.email ?? "",
        Department: e.user?.departmentName ?? "",
        Position: e.user?.position ?? "",
        Status: e.user?.status ?? "",
        "Blacklist Reason": e.reason ?? "",
        Attachment: e.attachmentPath ? new URL(e.attachmentPath, window.location.origin).href : "",
        "Added At": new Date(e.createdAt).toLocaleString(),
      }));
      const XLSX = await import("xlsx");
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, "Blacklist");
      XLSX.writeFile(wb, `blacklist-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(err);
      alert("Failed to export blacklist to Excel.");
    } finally {
      setExporting(false);
    }
  }

  function downloadPdf() {
    const tableRows = entries
      .map((e) => `
        <tr>
          <td>${e.user?.employeeId ?? ""}</td>
          <td>${e.user?.name ?? ""}</td>
          <td>${e.user?.email ?? ""}</td>
          <td>${e.user?.departmentName ?? ""}</td>
          <td>${e.user?.position ?? ""}</td>
          <td>${e.user?.status ?? ""}</td>
          <td>${e.reason ? e.reason.replace(/</g, "&lt;") : ""}</td>
          <td>${e.attachmentPath ? `<a href="${new URL(e.attachmentPath, window.location.origin).href}">View</a>` : ""}</td>
          <td>${new Date(e.createdAt).toLocaleString()}</td>
        </tr>`)
      .join("");

    const html = `<!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Blacklist Export</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 24px; }
            h1 { font-size: 18px; margin-bottom: 16px; }
            table { width: 100%; border-collapse: collapse; font-size: 12px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background: #f4f4f5; }
            a { color: #1d4ed8; text-decoration: none; }
          </style>
        </head>
        <body>
          <h1>Blacklisted Employees</h1>
          <table>
            <thead>
              <tr>
                <th>Employee ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Department</th>
                <th>Position</th>
                <th>Status</th>
                <th>Reason</th>
                <th>Attachment</th>
                <th>Added At</th>
              </tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
          <script>window.onload = function() { window.print(); }</script>
        </body>
      </html>`;

    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(html);
      printWindow.document.close();
    }
  }

  const entries = initialEntries || [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-slate-600">Total blacklisted employees: <span className="font-semibold text-slate-900">{entries.length}</span></p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportToExcel} disabled={exporting || entries.length === 0}>
            <Download className="mr-2 h-4 w-4" />
            Export Excel
          </Button>
          <Button variant="outline" size="sm" onClick={downloadPdf} disabled={entries.length === 0}>
            <Download className="mr-2 h-4 w-4" />
            Export PDF
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Employee</th>
              <th>Email</th>
              <th>Department</th>
              <th>Position</th>
              <th>Status</th>
              <th>Reason</th>
              <th>Attachment</th>
              <th>Added At</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td>{e.user ? `${e.user.employeeId} — ${e.user.name}` : e.userId}</td>
                <td>{e.user?.email ?? "—"}</td>
                <td>{e.user?.departmentName ?? "—"}</td>
                <td>{e.user?.position ?? "—"}</td>
                <td>{e.user?.status ?? "—"}</td>
                <td>{e.reason ?? "—"}</td>
                <td>
                  {e.attachmentPath ? (
                    <a href={e.attachmentPath} target="_blank" rel="noreferrer" className="text-blue-600 underline">
                      View
                    </a>
                  ) : (
                    "—"
                  )}
                </td>
                <td>{new Date(e.createdAt).toLocaleString()}</td>
                <td className="text-right">
                  <Button variant="ghost" size="sm" onClick={() => handleRemove(e.userId)} disabled={pending}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default BlacklistManager;
