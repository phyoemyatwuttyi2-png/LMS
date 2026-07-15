import dynamic from 'next/dynamic';

const AssignedTasksClient = dynamic(() => import('@/components/staff/assigned-tasks').then(m => m.default), { ssr: false });

export default function Page() {
  return (
    <div className="p-6 bg-slate-50">
      <div className="mx-auto max-w-7xl">
        <AssignedTasksClient />
      </div>
    </div>
  );
}
