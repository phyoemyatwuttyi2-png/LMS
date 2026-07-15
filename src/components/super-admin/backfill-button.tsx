"use client";

import { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export function BackfillManagerAssignmentsButton() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function runBackfill() {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/backfill-manager-assignments", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Backfill failed");
      setResult(`Updated leaves: ${data.updatedLeaves}, reports: ${data.updatedReports}`);
    } catch (err: any) {
      setResult(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card onClick={() => !loading && runBackfill()} className="cursor-pointer max-w-xs">
      <CardHeader>
        <CardTitle className="text-sm">{loading ? "Running backfill..." : "Backfill manager assignments"}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">Run an automated backfill to sync missing manager assignments.</p>
        {result && <p className="mt-2 text-sm text-muted-foreground">{result}</p>}
      </CardContent>
    </Card>
  );
}
