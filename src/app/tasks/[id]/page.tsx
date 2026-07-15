import dynamicImport from 'next/dynamic';
import { redirect } from 'next/navigation';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';

const TaskDetail = dynamicImport(() => import('@/components/staff/task-detail').then(m => m.default), { ssr: false });

export const dynamic = 'force-dynamic';

export default async function TaskDetailPage({ params }: { params: { id: string } }) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user) {
    redirect('/login');
  }

  const backUrl = session.user.role === 'MANAGER' ? '/manager/tasks' : '/staff/tasks';

  return <TaskDetail taskId={params.id} backUrl={backUrl} />;
}
