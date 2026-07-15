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
    const { action, newDueDate } = body; // action: 'accept' | 'reject'

    const task = await prisma.task.findUnique({ where: { id }, include: { assignees: true } });
    if (!task) return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });

    // only creator (manager) can decide
    if (task.createdById !== session.user.id) return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });

    // prevent re-decision if already approved/rejected
    const existingDecision = await prisma.taskHistory.findFirst({ where: { taskId: id, action: { in: ['EXTENSION_APPROVED', 'EXTENSION_REJECTED'] } } });
    if (existingDecision) return NextResponse.json({ success: false, message: 'Decision already finalized' }, { status: 400 });

    if (action === 'accept') {
      const data: any = { isExtended: true };
      if (newDueDate) data.dueDate = new Date(newDueDate);
      data.status = 'IN_PROGRESS';
      await prisma.task.update({ where: { id }, data });

      // notify assignees
      for (const a of task.assignees) {
        await prisma.notification.create({ data: { userId: a.userId, title: 'Extension Approved', message: `Your extension request for task ${task.title} was approved. New due: ${newDueDate || task.dueDate}`, link: `/tasks/${id}` } });
      }
        try {
          const emails = (await prisma.user.findMany({ where: { id: { in: task.assignees.map((a) => a.userId) } }, select: { email: true } })).map((u) => u.email).filter(Boolean) as string[];
          if (emails.length > 0) {
            await sendEmail({
              to: emails,
              subject: `Task extension approved: ${task.title}`,
              text: `Your extension request for task ${task.title} has been approved. New due date: ${newDueDate || task.dueDate}.\n\nReview: ${process.env.APP_URL || 'http://localhost:3000'}/tasks/${id}`,
            });
          }
        } catch (err) {
          console.error('task extension approved email failed', err);
        }

        const hist = await prisma.taskHistory.create({ data: { taskId: id, action: 'EXTENSION_APPROVED', details: JSON.stringify({ newDueDate }), actorId: session.user.id } });
        return NextResponse.json({ success: true, status: 'EXTENSION_APPROVED', historyId: hist.id });
      } else if (action === 'reject') {
        await prisma.task.update({ where: { id }, data: { status: 'IN_PROGRESS' } });
        for (const a of task.assignees) {
          await prisma.notification.create({ data: { userId: a.userId, title: 'Extension Rejected', message: `Your extension request for task ${task.title} was rejected.`, link: `/tasks/${id}` } });
        }
        try {
          const emails = (await prisma.user.findMany({ where: { id: { in: task.assignees.map((a) => a.userId) } }, select: { email: true } })).map((u) => u.email).filter(Boolean) as string[];
          if (emails.length > 0) {
            await sendEmail({
              to: emails,
              subject: `Task extension rejected: ${task.title}`,
              text: `Your extension request for task ${task.title} has been rejected.\n\nReview: ${process.env.APP_URL || 'http://localhost:3000'}/tasks/${id}`,
            });
          }
        } catch (err) {
          console.error('task extension rejected email failed', err);
        }

        const hist = await prisma.taskHistory.create({ data: { taskId: id, action: 'EXTENSION_REJECTED', details: null, actorId: session.user.id } });
        return NextResponse.json({ success: true, status: 'EXTENSION_REJECTED', historyId: hist.id });
      }

      return NextResponse.json({ success: false, message: 'Invalid action' }, { status: 400 });
    } catch (err) {
      console.error('extension decide error', err);
      return NextResponse.json({ success: false, message: 'Failed' }, { status: 500 });
    }
}

