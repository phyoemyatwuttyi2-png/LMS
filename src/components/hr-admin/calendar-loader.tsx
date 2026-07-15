"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";
import { Card, CardContent } from "@/components/ui/card";

const CalendarView = dynamic(() => import("./calendar-view").then((m) => m.CalendarView), {
  ssr: false,
});

export default function CalendarLoader(props: any) {
  return (
    <Suspense fallback={
      <Card className="rounded-3xl border border-slate-200/60 shadow-sm bg-white overflow-hidden">
        <CardContent className="p-6">
          <div className="animate-pulse">
            <div className="h-6 w-1/3 bg-slate-200 rounded mb-4" />
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="h-24 bg-slate-100 rounded" />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    }>
      {/* @ts-ignore dynamic calendar component */}
      <CalendarView {...props} />
    </Suspense>
  );
}
