export const dynamic = "force-dynamic";

import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import sendEmail from '@/lib/mailer';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const { id } = params;
    const fd = await req.formData();
    const file = fd.get('file') as unknown as File | null;
    if (!file || typeof (file as any).arrayBuffer !== 'function') return NextResponse.json({ success: false, message: 'Missing file' }, { status: 400 });

    const buffer = Buffer.from(await (file as any).arrayBuffer());
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'tasks');
    await fs.mkdir(uploadsDir, { recursive: true });
    const safeName = `${session.user.id}-${Date.now()}-${(file as any).name || 'attachment'}`.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    const filePath = path.join(uploadsDir, safeName);
    await fs.writeFile(filePath, buffer);
    const publicPath = `/uploads/tasks/${safeName}`;

    const task = await prisma.task.findUnique({ where: { id }, select: { title: true } });
    const att = await prisma.taskAttachment.create({ data: { taskId: id, filePath: publicPath, fileName: (file as any).name || safeName } });

    await prisma.taskHistory.create({ data: { taskId: id, action: 'ATTACHMENT_ADDED', details: att.fileName || att.filePath, actorId: session.user.id } });

    // notify assignees
    const assignees = await prisma.taskAssignee.findMany({ where: { taskId: id } });
    for (const a of assignees) {
      if (a.userId !== session.user.id) {
        await prisma.notification.create({ data: { userId: a.userId, title: 'Task Attachment Added', message: `A file was added to task`, link: `/tasks/${id}` } });
      }
    }

    try {
      const taskTitle = task?.title ?? 'task';
      const emails = (await prisma.user.findMany({ where: { id: { in: assignees.map((a) => a.userId) } }, select: { email: true } })).map((u) => u.email).filter(Boolean) as string[];
      if (emails.length > 0) {
        await sendEmail({
          to: emails,
          subject: `Attachment added to ${taskTitle}`,
          text: `A file was added to ${taskTitle}.\n\nView it here: ${process.env.APP_URL || 'http://localhost:3000'}/tasks/${id}`,
        });
      }
    } catch (err) {
      console.error('task attachment email failed', err);
    }

    return NextResponse.json({ success: true, data: att });
  } catch (err) {
    console.error('task attach error', err);
    return NextResponse.json({ success: false, message: 'Attach failed' }, { status: 500 });
  }
}
