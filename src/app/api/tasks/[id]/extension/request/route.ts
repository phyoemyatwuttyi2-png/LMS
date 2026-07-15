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
    const { requestedDueDate, reason, progress } = body;
    if (!requestedDueDate) return NextResponse.json({ success: false, message: 'Missing date' }, { status: 400 });

    const task = await prisma.task.findUnique({ where: { id }, include: { assignees: true, createdBy: true } });
    if (!task) return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });

    // check user is an assignee
    const userId = session.user.id;
    const isAssignee = task.assignees.some(a => a.userId === userId);
    if (!isAssignee) return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });

    const payload = {
      requestedDueDate,
      reason: reason || '',
      requestedBy: userId,
      requestedAt: new Date(),
      progress: progress !== undefined ? Number(progress) : undefined,
    };

    await prisma.task.update({
      where: { id },
      data: {
        status: 'EXTENSION_REQUESTED',
        extensionReason: JSON.stringify(payload),
        progress: progress !== undefined ? Number(progress) : task.progress,
      },
    });

    // notify manager (creator) and HR
    const hrUsers = await prisma.user.findMany({
      where: { role: { in: ['HR_ADMIN', 'HR_HOD'] }, isActive: true },
      select: { id: true, email: true },
    });
    const hrEmails = hrUsers.map((hr) => hr.email).filter(Boolean) as string[];

    // notify manager (creator)
    if (task.createdById) {
      await prisma.notification.create({ data: { userId: task.createdById, title: 'Extension Requested', message: `Extension requested for task ${task.title}`, link: `/manager/tasks` } });
      if (task.createdBy?.email) {
        try {
          await sendEmail({
            to: task.createdBy.email,
            cc: hrEmails.length > 0 ? hrEmails : undefined,
            subject: `Task extension requested: ${task.title}`,
            text: `${session.user.name || 'A user'} requested an extension for task ${task.title}.\n\nView it here: ${process.env.APP_URL || 'http://localhost:3000'}/manager/tasks`,
          });
        } catch (err) {
          console.error('task extension request email failed', err);
        }
      }
    }

    if (hrUsers.length > 0) {
      await prisma.notification.createMany({
        data: hrUsers.map((hr) => ({
          userId: hr.id,
          title: 'Task extension requested',
          message: `An extension request was submitted for task ${task.title}`,
          link: '/hr-admin/notifications',
        })),
      });
    }

    await prisma.taskHistory.create({ data: { taskId: id, action: 'EXTENSION_REQUESTED', details: JSON.stringify(payload), actorId: userId } });

    const taskInclude = {
      createdBy: { select: { id: true, name: true } },
      assignees: { include: { user: true } },
      attachments: true,
      history: true,
    };
    const finalTask = await prisma.task.findUnique({ where: { id }, include: taskInclude });

    return NextResponse.json({ success: true, data: finalTask });
  } catch (err) {
    console.error('extension request error', err);
    return NextResponse.json({ success: false, message: 'Failed' }, { status: 500 });
  }
}
