export const dynamic = "force-dynamic";

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import sendEmail from '@/lib/mailer';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const { id } = params;
    const body = await req.json();
    const { message } = body;
    if (!message) return NextResponse.json({ success: false, message: 'Missing message' }, { status: 400 });

    const task = await prisma.task.findUnique({ where: { id }, include: { assignees: true } });
    if (!task) return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });

    // only creator (manager) or assignee can reply; allow both
    const actorId = session.user.id;

    const hist = await prisma.taskHistory.create({ data: { taskId: id, action: 'REPLIED', details: message, actorId } });

    // notify assignees (if manager replied) or creator (if assignee replied)
    const recipientIds = task.createdById && session.user.id !== task.createdById
      ? [task.createdById]
      : task.assignees.map((a) => a.userId);

    if (task.createdById && session.user.id !== task.createdById) {
      await prisma.notification.create({ data: { userId: task.createdById, title: 'Manager Replied', message: `${session.user.name || 'Someone'} replied to task ${task.title}`, link: `/tasks/${id}` } });
    } else {
      // manager replied -> notify assignees
      for (const a of task.assignees) {
        if (a.userId !== session.user.id) {
          await prisma.notification.create({ data: { userId: a.userId, title: 'Manager Replied', message: `${session.user.name || 'Manager'} replied to task ${task.title}`, link: `/tasks/${id}` } });
        }
      }
    }

    if (recipientIds.length > 0) {
      try {
        const recipients = await prisma.user.findMany({ where: { id: { in: recipientIds } }, select: { email: true } });
        const emails = recipients.map((u) => u.email).filter(Boolean) as string[];
        if (emails.length > 0) {
          await sendEmail({
            to: emails,
            subject: `New reply on task: ${task.title}`,
            text: `${session.user.name || 'Someone'} replied to task ${task.title}.\n\nView it here: ${process.env.APP_URL || 'http://localhost:3000'}/tasks/${id}`,
          });
        }
      } catch (err) {
        console.error('task reply email failed', err);
      }
    }

    return NextResponse.json({ success: true, data: hist });
  } catch (err) {
    console.error('task reply error', err);
    return NextResponse.json({ success: false, message: 'Reply failed' }, { status: 500 });
  }
}
