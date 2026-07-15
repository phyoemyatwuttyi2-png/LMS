import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import dynamic from "next/dynamic";
import React from "react";

export const metadata = { title: "Manager Leave Request | Skylark LMS" };

const ManagerLeaveRequestPanel = dynamic(
  () => import("@/components/manager/ManagerLeaveRequestPanel"),
  { ssr: false }
);

export default async function ManagerLeaveRequestPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") throw new Error("Unauthorized");

  const manager = await prisma.user.findUnique({ where: { id: session.user.id }, include: { headedDepartment: true } });
  const team = manager?.headedDepartment
    ? await prisma.user.findMany({ where: { departmentId: manager.headedDepartment.id, isActive: true }, select: { id: true, name: true, position: true } })
    : [];

  const managerInfo = manager
    ? { id: manager.id, name: manager.name, position: manager.position || null, departmentName: manager.departmentName || null }
    : null;

  return (
    <div className="space-y-6">
      <ManagerLeaveRequestPanel team={team} manager={managerInfo} />
    </div>
  );
}
