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
    const { title, description, priority, status, dueDate, isExtended, extensionReason, assigneeIds } = body;

    const updateData: any = {};
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (priority !== undefined) updateData.priority = Number(priority);
    if (status !== undefined) updateData.status = status;
    if (dueDate !== undefined) updateData.dueDate = new Date(dueDate);
    if (isExtended !== undefined) updateData.isExtended = !!isExtended;
    if (extensionReason !== undefined) updateData.extensionReason = extensionReason;

    const task = await prisma.task.update({ where: { id }, data: updateData });
    const taskInclude = {
      createdBy: { select: { id: true, name: true } },
      assignees: { include: { user: true } },
      attachments: true,
      history: true,
    };

    // update assignees if provided
    if (Array.isArray(assigneeIds)) {
      // remove existing not in new list
      const existing = await prisma.taskAssignee.findMany({ where: { taskId: id } });
      const existingIds = existing.map(e => e.userId);
      const toRemove = existing.filter(e => !assigneeIds.includes(e.userId));
      for (const r of toRemove) await prisma.taskAssignee.delete({ where: { id: r.id } });
      const toAdd = assigneeIds.filter((u: string) => !existingIds.includes(u));
      for (const u of toAdd) {
        await prisma.taskAssignee.create({ data: { taskId: id, userId: u } });
        if (u !== session.user.id) {
          await prisma.notification.create({ data: { userId: u, title: 'Assigned to Task', message: `You were assigned to task ${task.title}`, link: `/tasks/${id}` } });
        }
      }

      if (toAdd.length > 0) {
        const assignedUsers = await prisma.user.findMany({ where: { id: { in: toAdd } }, select: { email: true, name: true } });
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
              link: `/tasks/${id}`,
            })),
          });
        }

        try {
          const emails = assignedUsers.map((u) => u.email).filter(Boolean) as string[];
          if (emails.length > 0) {
            await sendEmail({
              to: emails,
              subject: `Assigned to task: ${task.title}`,
              text: `You have been assigned to the task ${task.title}.\n\nView it here: ${process.env.APP_URL || 'http://localhost:3000'}/tasks/${id}`,
            });
          }
        } catch (err) {
          console.error('task assignment update email failed', err);
        }
      }
    }

    // create more specific history entries for status changes
    if (updateData.status) {
      const s = updateData.status;
      if (s === 'IN_PROGRESS') {
        await prisma.taskHistory.create({ data: { taskId: id, action: 'STARTED', details: 'Project started and is in progress', actorId: session.user.id } });
        // notify assignees
        const assignees = await prisma.taskAssignee.findMany({ where: { taskId: id } });
        for (const a of assignees) {
          if (a.userId !== session.user.id) {
            await prisma.notification.create({ data: { userId: a.userId, title: 'Task Started', message: `Task ${task.title} has been started by ${session.user.name || 'Manager'}`, link: `/tasks/${id}` } });
          }
        }
        try {
          const emails = (await prisma.user.findMany({ where: { id: { in: assignees.map((a) => a.userId) } }, select: { email: true } })).map((u) => u.email).filter(Boolean) as string[];
          if (emails.length > 0) {
            await sendEmail({
              to: emails,
              subject: `Task started: ${task.title}`,
              text: `Task ${task.title} has been started by ${session.user.name || 'Manager'}.\n\nView it here: ${process.env.APP_URL || 'http://localhost:3000'}/tasks/${id}`,
            });
          }
        } catch (err) {
          console.error('task started email failed', err);
        }
      } else if (s === 'COMPLETED') {
        // set progress to 100 when completed
        await prisma.task.update({ where: { id }, data: { progress: 100 } });
        await prisma.taskHistory.create({ data: { taskId: id, action: 'COMPLETED', details: 'Task marked completed', actorId: session.user.id } });
        const assignees = await prisma.taskAssignee.findMany({ where: { taskId: id } });
        for (const a of assignees) {
          if (a.userId !== session.user.id) {
            await prisma.notification.create({ data: { userId: a.userId, title: 'Task Completed', message: `Task ${task.title} was completed by ${session.user.name || 'Manager'}`, link: `/tasks/${id}` } });
          }
        }
        try {
          const emails = (await prisma.user.findMany({ where: { id: { in: assignees.map((a) => a.userId) } }, select: { email: true } })).map((u) => u.email).filter(Boolean) as string[];
          if (emails.length > 0) {
            await sendEmail({
              to: emails,
              subject: `Task completed: ${task.title}`,
              text: `Task ${task.title} was completed by ${session.user.name || 'Manager'}.\n\nView it here: ${process.env.APP_URL || 'http://localhost:3000'}/tasks/${id}`,
            });
          }
        } catch (err) {
          console.error('task completion email failed', err);
        }
      } else {
        await prisma.taskHistory.create({ data: { taskId: id, action: 'STATUS_UPDATED', details: JSON.stringify({ status: updateData.status }), actorId: session.user.id } });
      }
    } else {
      await prisma.taskHistory.create({ data: { taskId: id, action: 'UPDATED', details: JSON.stringify(updateData), actorId: session.user.id } });
    }

    const finalTask = await prisma.task.findUnique({ where: { id }, include: taskInclude });
    return NextResponse.json({ success: true, data: finalTask });
  } catch (err) {
    console.error('task update error', err);
    return NextResponse.json({ success: false, message: 'Update failed' }, { status: 500 });
  }
}
