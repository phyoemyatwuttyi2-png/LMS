import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";import { isHrUser } from "@/lib/session";import dynamic from "next/dynamic";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const ResignationFormClient = dynamic(() => import("@/components/staff/ResignationForm"), { ssr: false });

export const metadata = {
  title: "Submit Resignation | Skylark LMS",
};

export default async function NewResignationPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || !isHrUser(session)) return null;

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-slate-200/10 bg-white p-6 shadow-sm max-w-3xl mx-auto">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Resignation Form</h1>
            <p className="text-sm text-slate-600 mt-2">Submit a resignation on behalf of an employee.</p>
          </div>
          <div>
            <a href="/hr-admin/resignations" aria-label="Open Resign Requests">
              <Button variant="outline" size="sm">Resign Requests</Button>
            </a>
          </div>
        </div>
      </div>

      <div className="flex justify-center">
        <div className="max-w-3xl w-full">
          <Card>
            <CardContent>
              <ResignationFormClient />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
