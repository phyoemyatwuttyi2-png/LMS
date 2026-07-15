"use client";

import { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export function BackfillManagerDepartmentsButton() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function runBackfill() {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/backfill-manager-departments", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Backfill failed");
      setResult(`Filled names: ${data.updatedFromDeptName}, head assignments: ${data.updatedHeadAssignments}`);
    } catch (err: any) {
      setResult(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card onClick={() => !loading && runBackfill()} className="cursor-pointer max-w-xs">
      <CardHeader>
        <CardTitle className="text-sm">{loading ? "Running dept backfill..." : "Backfill manager departments"}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">Fill missing department names and assign department heads automatically.</p>
        {result && <p className="mt-2 text-sm text-muted-foreground">{result}</p>}
      </CardContent>
    </Card>
  );
}
