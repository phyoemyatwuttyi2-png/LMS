"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

export function CleanupOrphansCard() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function runCleanup() {
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/cleanup-orphans", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Cleanup failed");
      setResult(data.message || "Cleanup completed");
    } catch (err: any) {
      setResult(err?.message || String(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card onClick={() => !loading && runCleanup()} className="cursor-pointer max-w-xs">
      <CardHeader>
        <CardTitle className="text-sm">{loading ? "Running cleanup..." : "Cleanup orphans"}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">Remove orphaned records created during imports or backfills.</p>
        {result && <p className="mt-2 text-sm text-muted-foreground">{result}</p>}
      </CardContent>
    </Card>
  );
}
