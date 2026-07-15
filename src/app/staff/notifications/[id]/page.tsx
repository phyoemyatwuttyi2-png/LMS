import React from 'react';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import Link from 'next/link';
import { NotificationUpdatedSync } from '@/components/notification-updated-sync';
import SalaryDetailBox from '@/components/staff/salary-detail-box';

export default async function NotificationDetailPage({ params }: { params: { id: string } }) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user?.email) return <div className="p-8">Please sign in</div>;

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return <div className="p-8">Unauthorized</div>;

  const id = params.id;
  const note = await prisma.notification.findUnique({ where: { id } });
  if (!note || note.userId !== user.id) return <div className="p-8">Not found</div>;

  // mark as read if not already
  if (!note.isRead) {
    await prisma.notification.update({ where: { id }, data: { isRead: true } });
  }

  return (
    <div className="max-w-3xl mx-auto py-8">
      <NotificationUpdatedSync />
      <div className="mb-4">
        <Link href="/staff/notifications" className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200 hover:text-slate-900">
          ← Back
        </Link>
      </div>
      {note.title && note.title.toLowerCase().includes('salary') && note.message && note.message.includes('Basic Salary') ? (
        <div>
          <div className="mb-4">
            <h2 className="text-xl font-semibold">{note.title}</h2>
            <div className="text-xs text-muted-foreground">{new Date(note.createdAt).toLocaleString()}</div>
          </div>
          <SalaryDetailBox message={note.message} />
        </div>
      ) : (
        <div className="bg-white shadow rounded p-6">
          <h2 className="text-xl font-semibold">{note.title}</h2>
          <div className="text-xs text-muted-foreground mt-1">{new Date(note.createdAt).toLocaleString()}</div>
          <div className="mt-4 whitespace-pre-wrap">{note.message}</div>
          {note.link ? (
            <div className="mt-4">
              <Link href={note.link} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-200 hover:text-slate-900">
                Open related page
              </Link>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
