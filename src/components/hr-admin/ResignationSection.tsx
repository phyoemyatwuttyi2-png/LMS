"use client";

import React, { useState } from "react";
import ResignationForm from "@/components/staff/ResignationForm";
import ResignationActions from "@/components/hr-admin/ResignationActions";
import { Button } from "@/components/ui/button";

type Resignation = {
  id: string;
  user: { id: string; name: string; email: string } | null;
  resignationDate: string;
  reason: string | null;
  status: string | null;
};

export default function ResignationSection({ resignations }: { resignations: Resignation[] }) {
  const [showForm, setShowForm] = useState(false);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Resignation Requests</h2>
        <div>
          <Button size="sm" onClick={() => setShowForm((s) => !s)}>{showForm ? 'Hide Resign Form' : 'Resign Form'}</Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm text-foreground">
          <thead className="bg-secondary text-muted-foreground">
            <tr>
              <th className="px-4 py-4">Employee</th>
              <th className="px-4 py-4">Resignation date</th>
              <th className="px-4 py-4">Reason</th>
              <th className="px-4 py-4">Status</th>
              <th className="px-4 py-4">Action</th>
            </tr>
          </thead>
          <tbody>
            {resignations.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-16 text-center text-muted-foreground">No resignations submitted.</td>
              </tr>
            ) : (
              resignations.map((r) => (
                <tr key={r.id} className="border-t border-border last:border-b">
                  <td className="px-4 py-4">
                    <p className="font-medium text-foreground">{r.user?.name}</p>
                    <p className="text-xs text-muted-foreground">{r.user?.email}</p>
                  </td>
                  <td className="px-4 py-4">{r.resignationDate}</td>
                  <td className="px-4 py-4 text-muted-foreground max-w-xs truncate">{r.reason}</td>
                  <td className="px-4 py-4">{r.status}</td>
                  <td className="px-4 py-4">
                    <ResignationActions id={r.id} status={r.status} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="mt-6">
          <ResignationForm onCancel={() => setShowForm(false)} />
        </div>
      )}
    </div>
  );
}
