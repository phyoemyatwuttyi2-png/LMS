"use client";

import Link from "next/link";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

export function EmployeeAccountsManager({ employees }: { employees: any[] }) {
  const [query, setQuery] = useState("");

  const filteredEmployees = employees.filter((employee) => {
    const q = query.toLowerCase().trim();
    return (
      employee.name.toLowerCase().includes(q) ||
      employee.employeeId.toLowerCase().includes(q) ||
      employee.role.toLowerCase().includes(q) ||
      employee.department?.name?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-8 p-4 lg:p-6">
      <Card>
        <CardContent className="space-y-4">
          <p className="text-xs uppercase tracking-[0.35em] text-muted-foreground">Super Admin</p>
          <h1 className="text-3xl font-semibold text-card-foreground">Employee Profiles</h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Review staff profile records and view employee history. HR handles direct staff account changes, while Super Admin focuses on oversight and monitoring.
          </p>
        </CardContent>
      </Card>

      <Card className="bg-secondary">
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">Profile directory</h2>
              <p className="text-sm text-slate-600">Search staff profiles by name, ID, role, or department.</p>
            </div>
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search employee profiles"
              className="max-w-md"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">Employee profiles</h2>
              <p className="text-sm text-slate-600">Open a profile to inspect leave data, department assignment, and HR activity logs.</p>
            </div>
            <div className="text-sm text-slate-500">Showing {filteredEmployees.length} of {employees.length}</div>
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="data-table">
              <thead className="bg-secondary text-secondary-foreground">
                <tr>
                  <th className="px-3 py-3 text-left">Employee</th>
                  <th className="px-3 py-3 text-left">Role</th>
                  <th className="px-3 py-3 text-left">Department</th>
                  <th className="px-3 py-3 text-left">Employment type</th>
                  <th className="px-3 py-3 text-left">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((employee) => (
                  <tr key={employee.id} className="border-t border-border hover:bg-secondary/30">
                    <td className="px-3 py-3">
                      <div className="font-medium text-card-foreground">{employee.name}</div>
                      <div className="text-xs text-muted-foreground">{employee.employeeId}</div>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">{employee.role}</td>
                    <td className="px-3 py-3 text-muted-foreground">{employee.department?.name ?? "Unassigned"}</td>
                    <td className="px-3 py-3 text-muted-foreground">{employee.employmentType ?? "—"}</td>
                    <td className="px-3 py-3">
                      <Link href={`/super-admin/employees/${employee.id}`} className="text-secondary-foreground hover:underline font-semibold">
                        View profile
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
