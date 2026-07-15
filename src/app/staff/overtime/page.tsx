import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import React from "react";
import dynamic from "next/dynamic";

const StaffOvertimeForm = dynamic(() => import("@/components/StaffOvertimeForm").then((m) => m.StaffOvertimeForm), { ssr: false });

export default async function StaffOvertimePage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== "EMPLOYEE") throw new Error("Unauthorized");

  const schedules = await prisma.overtimeSchedule.findMany({ where: { userId: session.user.id }, include: { manager: true }, orderBy: { startDateTime: "desc" } });

  return (
    <div className="p-6 mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold mb-4 text-center">Overtime</h1>

      <section className="mb-6 flex justify-center">
        <div className="w-full">
          <StaffOvertimeForm />
        </div>
      </section>

      <section>
        
        <ul className="space-y-2">
          {schedules.map((s) => (
            <li key={s.id} className="rounded border p-3 bg-white">
              <div className="flex justify-between">
                <div>
                  <div className="font-medium">{new Date(s.startDateTime).toLocaleString()} — {new Date(s.endDateTime).toLocaleString()}</div>
                  <div className="text-sm text-slate-500">Manager: {s.manager?.name || "—"}</div>
                </div>
                <div className="text-sm">{s.totalHours}h • {s.status}</div>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
