import { formatDate } from '@/lib/utils';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { isHrUser } from '@/lib/session';

import ResignationActions from './ResignationActions';

export default async function ResignRequestTable({ limit }: { limit?: number }) {
  const session = (await getServerSession(authOptions as any)) as any;
  const isAuthorized = session?.user && (isHrUser(session) || session.user.role === 'SUPER_ADMIN');

  let resignations: any[] = [];
  try {
    const { prisma } = await import('@/lib/prisma');
    resignations = await prisma.resignationRequest.findMany({
      where: {
        user: { role: { not: { in: ['MANAGER', 'HR_ADMIN'] } } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit ?? undefined,
      include: { user: true, manager: true },
    });
  } catch (err) {
    // log DB error and render friendly message instead of throwing
    // eslint-disable-next-line no-console
    console.error('ResignRequestTable DB error', (err as any)?.stack ?? err);
    return (
      <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <strong>Failed to load resignation requests:</strong>
        <div>{String((err as any)?.message ?? err)}</div>
      </div>
    );
  }

  function friendlyStatus(s: string) {
    if (!s) return 'Pending';
    if (s === 'REJECTED') return 'Rejected';
    if (s === 'ACCEPTED' || s === 'FINALIZED') return 'Accepted';
    return 'Pending';
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50">
          <tr className="text-left">
            <th className="p-3 font-medium">Employee Name</th>
            <th className="p-3 font-medium">Employee ID</th>
            <th className="p-3 font-medium">Department</th>
            <th className="p-3 font-medium">Position</th>
            <th className="p-3 font-medium">Resignation Date</th>
            <th className="p-3 font-medium">Reason</th>
            <th className="p-3 font-medium">Current Status</th>
            <th className="p-3 font-medium">Submitted At</th>
            <th className="p-3 font-medium">Action</th>
          </tr>
        </thead>
        <tbody>
          {resignations.map((r) => (
            <tr key={r.id} className="border-t">
              <td className="p-3 font-medium">{r.user?.name ?? r.userId}</td>
              <td className="p-3">{r.user?.employeeId}</td>
              <td className="p-3">{r.user?.departmentName}</td>
              <td className="p-3">{r.user?.position}</td>
              <td className="p-3">{formatDate(r.resignationDate)}</td>
              <td className="p-3 text-muted-foreground max-w-xs truncate">{r.reason}</td>
              <td className="p-3">{friendlyStatus(r.status)}</td>
              <td className="p-3 text-xs text-muted-foreground">{r.createdAt.toISOString()}</td>
              <td className="p-3">
                {isAuthorized ? (
                  // client component for actions
                  // @ts-ignore
                  <ResignationActions id={r.id} status={r.status} />
                ) : (
                  <span className="text-xs text-muted-foreground">Not authorized</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
