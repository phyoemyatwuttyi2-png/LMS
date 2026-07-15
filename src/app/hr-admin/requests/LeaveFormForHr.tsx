"use client";

import React from "react";
import ManagerLeaveForm from "@/components/manager/ManagerLeaveForm";

export default function LeaveFormForHr(props: any) {
  return (
    <ManagerLeaveForm
      endpoint="/api/leave/submit"
      successHref="/hr-admin/requests"
      {...props}
    />
  );
}
