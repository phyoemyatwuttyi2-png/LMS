import React from 'react';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { isHrUser } from '@/lib/session';
import Link from 'next/link';
import { NotificationUpdatedSync } from '@/components/notification-updated-sync';
import SalaryDetailBox from '@/components/staff/salary-detail-box';

export default async function HrAdminNotificationDetailPage({ params }: { params: { id: string } }) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user?.email || !isHrUser(session)) return <div className="p-8">Please sign in as HR Admin</div>;

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return <div className="p-8">Unauthorized</div>;

  const note = await prisma.notification.findUnique({ where: { id: params.id } });
  if (!note || note.userId !== user.id) return <div className="p-8">Not found</div>;

  if (!note.isRead) {
    await prisma.notification.update({ where: { id: note.id }, data: { isRead: true } });
  }

  const isSalaryMessage = note.title?.toLowerCase().includes('salary') && note.message?.includes('Basic Salary');

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
      <NotificationUpdatedSync />
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link href="/hr-admin/notifications" className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200 hover:text-slate-900">
            ← Back
          </Link>
        </div>
      </div>
      {isSalaryMessage ? (
        <div className="space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-sky-700">Salary Details</p>
                <h1 className="mt-3 text-2xl font-semibold text-slate-900">{note.title}</h1>
              </div>
              <div className="rounded-3xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm">
                <span className="text-slate-500 block text-xs uppercase">Issued</span>
                <span className="mt-1 block text-base text-slate-900">{new Date(note.createdAt).toLocaleString()}</span>
              </div>
            </div>
          </div>
          <SalaryDetailBox message={note.message} />
        </div>
      ) : (
        <div className="bg-white shadow rounded p-6">
          <h2 className="text-xl font-semibold">{note.title}</h2>
          <div className="text-xs text-muted-foreground mt-1">{new Date(note.createdAt).toLocaleString()}</div>
          <div className="mt-4 whitespace-pre-wrap">{note.message}</div>
        </div>
      )}
    </div>
  );
}
