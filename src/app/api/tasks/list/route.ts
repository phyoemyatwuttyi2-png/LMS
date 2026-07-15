export const dynamic = "force-dynamic";

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const url = new URL(req.url);
    const forUser = url.searchParams.get('for') || 'assigned';

    let tasks;
    const taskInclude = {
      createdBy: { select: { id: true, name: true } },
      assignees: { include: { user: true } },
      attachments: true,
      history: true,
    };

    if (forUser === 'created') {
      tasks = await prisma.task.findMany({ where: { createdById: session.user.id }, include: taskInclude });
    } else {
      // assigned to user
      tasks = await prisma.task.findMany({ where: { assignees: { some: { userId: session.user.id } } }, include: taskInclude });
    }

    return NextResponse.json({ success: true, data: tasks });
  } catch (err) {
    console.error('task list error', err);
    return NextResponse.json({ success: false, message: 'List failed' }, { status: 500 });
  }
}
