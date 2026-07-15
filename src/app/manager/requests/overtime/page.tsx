import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import dynamic from "next/dynamic";
import React, { Suspense } from "react";

export const metadata = { title: "Manager Overtime Request | Skylark LMS" };

export default async function ManagerOvertimeRequestPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") throw new Error("Unauthorized");

  await prisma.user.findUnique({ where: { id: session.user.id } });

  const ManagerOvertimeForm = dynamic(() => import("@/components/manager/ManagerOvertimeForm"), { ssr: false });

  return (
    <div className="p-6 mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold mb-4 text-center">Request Overtime</h1>
      <p className="mb-4 text-sm text-slate-600 text-center">Request overtime approval for yourself; submissions are routed to Super Admin for review and approval.</p>
      <div className="flex justify-center">
        <Suspense fallback={<div>Loading form…</div>}>
          <ManagerOvertimeForm />
        </Suspense>
      </div>
    </div>
  );
}
