"use client";

import React from "react";
import UniversalLeaveForm from "@/components/leave/UniversalLeaveForm";

export default function ManagerLeaveForm(props: any) {
  const endpoint = props?.endpoint ?? "/api/manager/leave/submit";
  return <UniversalLeaveForm endpoint={endpoint} {...props} />;
}
