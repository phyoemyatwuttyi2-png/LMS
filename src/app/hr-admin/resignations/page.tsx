import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { isHrUser } from '@/lib/session';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import ResignRequestTable from '@/components/hr-admin/ResignRequestTable';
import { Card, CardContent } from '@/components/ui/card';
import ResignationFormContainer, { ResignFormButton } from '@/components/hr-admin/ResignFormController';

export const metadata = { title: 'Resignation Requests | HR' };

export default async function HrResignationsPage() {
  const session = await getServerSession(authOptions as any) as any;
  if (!session?.user || (!isHrUser(session) && session.user.role !== 'SUPER_ADMIN')) {
    redirect('/login');
  }

  const totalRequests = await prisma.resignationRequest.count({
    where: {
      user: { role: { not: { in: ['MANAGER', 'HR_ADMIN'] } } },
    },
  });

  return (
    <div className="space-y-8">
      <div className="rounded-[32px] border border-slate-200/80 bg-gradient-to-br from-slate-50 to-white p-8 shadow-[0_16px_50px_rgba(15,23,42,0.08)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-slate-500">Resignation requests</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">View and manage employee resignations</h1>

          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="rounded-3xl bg-slate-900/5 px-4 py-3 text-sm text-slate-600 shadow-sm">Total requests: <span className="font-semibold text-slate-900">{totalRequests}</span></div>
            <ResignFormButton role={session.user.role} />
          </div>
        </div>
      </div>

      <Card className="overflow-hidden rounded-[28px] border border-slate-200 shadow-sm shadow-slate-900/5 bg-white">
        <CardContent className="p-0">
          <div className="border-b border-slate-200 bg-slate-50 px-6 py-4">
            <h2 className="text-lg font-semibold text-slate-900">Resignation request list</h2>
            <p className="mt-1 text-sm text-slate-600">Pending and completed resignations are shown with actions for authorized users.</p>
          </div>
          <div className="overflow-x-auto p-6">
            {/* server component renders table with actions for authorized users */}
            {/* @ts-ignore */}
            <ResignRequestTable />
          </div>
        </CardContent>
      </Card>

      <ResignationFormContainer />
    </div>
  );
}
