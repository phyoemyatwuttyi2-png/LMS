"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Dialog } from "@/components/ui/dialog";
import ResignationForm from "@/components/staff/ResignationForm";

const ManagerLeaveForm = dynamic(() => import("@/components/manager/ManagerLeaveForm"), { ssr: false });

export default function ManagerLeaveRequestPanel({
  team,
  manager,
}: {
  team: { id: string; name: string; position: string | null }[];
  manager: { id: string; name: string; position: string | null; departmentName: string | null } | null;
}) {
  const [showResign, setShowResign] = useState(false);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200/10 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-semibold mb-2">Submit Leave Request</h1>
            <p className="text-sm text-slate-600">Submit a leave request on behalf of yourself or a team member; submissions are routed to Super Admin for review and approval.</p>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="rounded-3xl border border-slate-200/10 bg-white p-6 shadow-sm">
          <ManagerLeaveForm team={team} manager={manager} onOpenResign={() => setShowResign(true)} />
        </div>
      </div>

      <Dialog
        open={showResign}
        onClose={() => setShowResign(false)}
        title="Submit Resignation"
        description="Please complete the resignation form below to submit your request."
        size="lg"
      >
        <ResignationForm userOptions={team} onCancel={() => setShowResign(false)} inDialog />
      </Dialog>
    </div>
  );
}
