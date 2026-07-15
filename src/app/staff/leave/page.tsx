"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { PageHeader } from "@/components/super-admin/page-header";
import UniversalLeaveForm from "@/components/leave/UniversalLeaveForm";
import { Dialog } from "@/components/ui/dialog";

const ResignationForm = dynamic(() => import("@/components/staff/ResignationForm"), { ssr: false });

export default function StaffLeavePage() {
  const [showResign, setShowResign] = useState(false);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Leave Requests"
        description="Submit leave requests, view eligible leave types, and track status from your staff dashboard."
      />

      <div className="page-container">
        <UniversalLeaveForm excludedLeaveTypes={["REPLACEMENT"]} onOpenResign={() => setShowResign(true)} />
      </div>

      <Dialog open={showResign} onClose={() => setShowResign(false)} title="Resignation Form" size="xl">
        {/* @ts-ignore */}
        <ResignationForm inDialog={true} onCancel={() => setShowResign(false)} />
      </Dialog>
    </div>
  );
}
