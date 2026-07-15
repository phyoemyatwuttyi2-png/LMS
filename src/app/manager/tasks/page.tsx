import React from 'react';
import dynamic from 'next/dynamic';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';
import { buildAssignableStaffFilter } from '@/lib/task-assignment';

const TaskForm = dynamic(() => import('@/components/manager/task-form').then(m => m.TaskForm), { ssr: false });
const TaskDashboard = dynamic(() => import('@/components/manager/task-dashboard').then(m => m.default), { ssr: false });

export default async function ManagerTasksPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user?.id) {
    return null;
  }

  const manager = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      departmentId: true,
      departmentName: true,
      headedDepartment: { select: { id: true, name: true } },
    },
  });

  const staffFilter = buildAssignableStaffFilter(manager);
  const users = staffFilter
    ? await prisma.user.findMany({
        where: {
          role: 'EMPLOYEE',
          ...staffFilter,
          id: { not: session.user.id },
          isActive: true,
        },
        select: { id: true, name: true, username: true, position: true, departmentName: true },
        orderBy: [{ name: 'asc' }],
      })
    : [];

  return (
    <div className="max-w-5xl mx-auto py-8">
      <h1 className="text-3xl font-semibold mb-4 text-slate-900">Task Assignments</h1>
      <p className="mb-6 text-sm text-slate-600">Assign work to your team and review task status in one clean interface.</p>

      <div className="space-y-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          {/* @ts-ignore */}
          <TaskForm users={users} />
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          {/* @ts-ignore */}
          <TaskDashboard />
        </div>
      </div>
    </div>
  );
}
