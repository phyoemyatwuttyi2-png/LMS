export const dynamic = "force-dynamic";

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import sendEmail from '@/lib/mailer';
import { prisma } from '@/lib/prisma';

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const { id } = params;
    const body = await req.json();
    const { progress } = body;
    if (progress === undefined || isNaN(Number(progress))) return NextResponse.json({ success: false, message: 'Invalid progress' }, { status: 400 });

    const existingTask = await prisma.task.findUnique({ where: { id } });
    if (!existingTask) return NextResponse.json({ success: false, message: 'Task not found' }, { status: 404 });
    if (existingTask.status === 'EXTENSION_REQUESTED') {
      return NextResponse.json({ success: false, message: 'Cannot update progress while extension request is pending' }, { status: 400 });
    }

    // update task progress and mark completed when it reaches 100%
    const updateData: any = { progress: Number(progress) };
    if (Number(progress) >= 100) updateData.status = 'COMPLETED';

    const task = await prisma.task.update({
      where: { id },
      data: updateData,
      include: {
        createdBy: { select: { id: true, name: true } },
        assignees: { include: { user: true } },
        attachments: true,
        history: true,
      },
    });
    await prisma.taskHistory.create({ data: { taskId: id, action: 'PROGRESS_UPDATED', details: JSON.stringify({ progress: Number(progress) }), actorId: session.user.id } });

    if (Number(progress) >= 100 && existingTask.status !== 'COMPLETED') {
      await prisma.taskHistory.create({ data: { taskId: id, action: 'COMPLETED', details: 'Task completed by progress reaching 100%', actorId: session.user.id } });
    }

    // notify assignees about progress update
    const assignees = await prisma.taskAssignee.findMany({ where: { taskId: id } });
    for (const a of assignees) {
      if (a.userId !== session.user.id) {
        await prisma.notification.create({ data: { userId: a.userId, title: 'Task Progress Updated', message: `Progress for task ${task.title} updated to ${Number(progress)}%`, link: `/tasks/${id}` } });
      }
    }

    try {
      const emails = (await prisma.user.findMany({ where: { id: { in: assignees.map((a) => a.userId) } }, select: { email: true } })).map((u) => u.email).filter(Boolean) as string[];
      if (emails.length > 0) {
        await sendEmail({
          to: emails,
          subject: `Progress update: ${task.title}`,
          text: `Progress for task ${task.title} has been updated to ${Number(progress)}%.\n\nView it here: ${process.env.APP_URL || 'http://localhost:3000'}/tasks/${id}`,
        });
      }
    } catch (err) {
      console.error('task progress email failed', err);
    }

    return NextResponse.json({ success: true, data: task });
  } catch (err) {
    console.error('progress update error', err);
    return NextResponse.json({ success: false, message: 'Failed' }, { status: 500 });
  }
}
