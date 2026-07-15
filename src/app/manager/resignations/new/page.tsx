import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import dynamic from "next/dynamic";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";

const ResignationFormClient = dynamic(() => import("@/components/staff/ResignationForm"), { ssr: false });

export const metadata = {
  title: "Submit Resignation | Manager",
};

export default async function ManagerNewResignationPage({ searchParams }: { searchParams?: { employeeId?: string } }) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== "MANAGER") return null;

  // load direct reports for manager to allow "submit on behalf" selection
  const team = await prisma.user.findMany({ where: { department: { headId: session.user.id } }, select: { id: true, name: true } });
  const initialEmployeeId = searchParams?.employeeId ?? null;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200/10 bg-white p-6 shadow-sm max-w-3xl mx-auto">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Resignation Form</h1>
            <p className="text-sm text-slate-600 mt-2">Submit a resignation on behalf of an employee or yourself.</p>
          </div>
          <div>
            <a href="/resign/request" aria-label="Open Resign Request">
              <Button variant="outline" size="sm">Resign Request</Button>
            </a>
          </div>
        </div>
      </div>

      <div className="flex justify-center">
        <div className="max-w-3xl w-full">
          <Card>
            <CardContent>
              {/* @ts-ignore */}
              <ResignationFormClient initialUserId={initialEmployeeId} userOptions={team} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
