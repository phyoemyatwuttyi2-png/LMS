export const dynamic = "force-dynamic";

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import sendEmail from '@/lib/mailer';
import { prisma } from '@/lib/prisma';
import { buildAssignableStaffFilter, filterAssignableStaffIds } from '@/lib/task-assignment';

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { title, description, priority = 3, startDate, dueDate, assigneeIds = [] } = body;
    if (!title) return NextResponse.json({ success: false, message: 'Missing title' }, { status: 400 });

    const manager = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, departmentId: true, departmentName: true, headedDepartment: { select: { id: true, name: true } } },
    });
    const staffFilter = buildAssignableStaffFilter(manager);

    let allowedAssigneeIds: string[] = [];
    if (staffFilter) {
      const eligibleStaff = await prisma.user.findMany({
        where: {
          role: 'EMPLOYEE',
          ...staffFilter,
          id: { not: session.user.id },
          isActive: true,
        },
        select: { id: true },
      });
      allowedAssigneeIds = eligibleStaff.map((user) => user.id);
    }

    const assignedIds = Array.isArray(assigneeIds) ? filterAssignableStaffIds(allowedAssigneeIds, assigneeIds) : [];

    const data: any = {
      title,
      description,
      priority: Number(priority) || 3,
      createdById: session.user.id,
    };
    if (startDate) data.startDate = new Date(startDate);
    if (dueDate) data.dueDate = new Date(dueDate);

    const task = await prisma.task.create({
      data,
    });

    // create assignees
    for (const userId of assignedIds) {
      await prisma.taskAssignee.create({ data: { taskId: task.id, userId } });
      if (userId !== session.user.id) {
        await prisma.notification.create({ data: { userId, title: 'New Task Assigned', message: `You were assigned task: ${task.title}`, link: `/tasks/${task.id}` } });
      }
    }

    if (assignedIds.length > 0) {
      const assignedUsers = await prisma.user.findMany({ where: { id: { in: assignedIds } }, select: { email: true, name: true } });
      const assigneeNames = assignedUsers.map((u) => u.name || 'Staff').join(', ');

      const hrUsers = await prisma.user.findMany({
        where: { role: { in: ['HR_ADMIN', 'HR_HOD'] }, isActive: true },
        select: { id: true },
      });
      if (hrUsers.length > 0) {
        await prisma.notification.createMany({
          data: hrUsers.map((hr) => ({
            userId: hr.id,
            title: 'Task Assigned to Staff',
            message: `Manager ${session.user.name || session.user.email} assigned task "${task.title}" to ${assigneeNames}.`,
            link: `/tasks/${task.id}`,
          })),
        });
      }

      try {
        const emails = assignedUsers.map((u) => u.email).filter(Boolean) as string[];
        if (emails.length > 0) {
          await sendEmail({
            to: emails,
            subject: `You were assigned task: ${task.title}`,
            text: `A new task was assigned to you: ${task.title}\n\nView it here: ${process.env.APP_URL || 'http://localhost:3000'}/tasks/${task.id}`,
          });
        }
      } catch (err) {
        console.error('task assignment email failed', err);
      }
    }

    // record history
    await prisma.taskHistory.create({ data: { taskId: task.id, action: 'CREATED', details: `Task created by ${session.user.name || session.user.email}`, actorId: session.user.id } });

    return NextResponse.json({ success: true, data: task });
  } catch (err) {
    console.error('task create error', err);
    return NextResponse.json({ success: false, message: 'Create failed' }, { status: 500 });
  }
}
