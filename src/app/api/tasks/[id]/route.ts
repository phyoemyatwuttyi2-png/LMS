import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { id } = params;
  if (!id) {
    return NextResponse.json({ success: false, message: 'Missing task id' }, { status: 400 });
  }

  const task = await prisma.task.findUnique({
    where: { id },
    include: {
      createdBy: { select: { id: true, name: true } },
      assignees: { include: { user: true } },
      attachments: true,
      history: true,
    },
  });

  if (!task) {
    return NextResponse.json({ success: false, message: 'Task not found' }, { status: 404 });
  }

  const assigneeIds = task.assignees.map(a => a.userId);
  if (session.user.role !== 'SUPER_ADMIN' && session.user.role !== 'MANAGER' && !assigneeIds.includes(session.user.id)) {
    return NextResponse.json({ success: false, message: 'Unauthorized to view this task' }, { status: 403 });
  }

  return NextResponse.json({ success: true, data: task });
}
