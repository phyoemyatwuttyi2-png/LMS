export const dynamic = "force-dynamic";

import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import sendEmail from '@/lib/mailer';
import { prisma } from '@/lib/prisma';
import { getDepartmentHeadIdForUser } from '@/lib/departmentHelpers';

export async function POST(req: Request) {
  try {
    const session = (await getServerSession(authOptions as any)) as any;
    if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const fd = await req.formData();
    const resignationDateStr = fd.get('resignationDate') as string | null;
    const reason = (fd.get('reason') as string | null) ?? null;
    const comments = (fd.get('comments') as string | null) ?? null;
    const file = fd.get('attachment') as unknown as File | null;

    if (!resignationDateStr || !reason) {
      return NextResponse.json({ success: false, message: 'Missing required fields' }, { status: 400 });
    }

    const resignationDate = new Date(resignationDateStr);
    if (isNaN(resignationDate.getTime())) {
      return NextResponse.json({ success: false, message: 'Invalid resignation date' }, { status: 400 });
    }

    let attachmentPath: string | null = null;
    if (file && typeof (file as any).arrayBuffer === 'function') {
      const buffer = Buffer.from(await file.arrayBuffer());
      const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'resignations');
      await fs.mkdir(uploadsDir, { recursive: true });
      const safeName = `${session.user.id}-${Date.now()}-${(file as any).name || 'attachment'}`.replace(/[^a-zA-Z0-9.\-_]/g, '_');
      const filePath = path.join(uploadsDir, safeName);
      await fs.writeFile(filePath, buffer);
      attachmentPath = `/uploads/resignations/${safeName}`;
    }

    // determine target user: allow managers to submit on behalf
    let targetUserId = session.user.id;
    const fdUserId = fd.get('userId') as string | null;
    if (fdUserId) {
      // only allow if actor is manager and the target user reports to them or actor is admin
      const actor = await prisma.user.findUnique({ where: { id: session.user.id }, include: { department: true } });
      if (actor?.role === 'MANAGER') {
        // check if the target user exists and belongs to a department where actor is head
        const target = await prisma.user.findUnique({ where: { id: fdUserId }, include: { department: true } });
        const isDirectReport = target && target.departmentId && actor.department && target.departmentId === actor.department.id;
        if (!isDirectReport) {
          return NextResponse.json({ success: false, message: 'Not authorized to submit on behalf of this user' }, { status: 403 });
        }
        targetUserId = fdUserId;
      } else {
        return NextResponse.json({ success: false, message: 'Not authorized to set target user' }, { status: 403 });
      }
    }

    // create resignation request
    const createData: any = {
      userId: targetUserId,
      resignationDate,
      reason,
      comments,
      attachmentPath,
      status: 'PENDING_MANAGER',
    };

    // if actor is a manager submitting on behalf, record managerId
    const actor = await prisma.user.findUnique({ where: { id: session.user.id } });
    if (actor?.role === 'MANAGER' && fdUserId && fdUserId !== session.user.id) {
      createData.managerId = session.user.id;
    }

    // Determine the target user details for approval routing.
    const targetUser = await prisma.user.findUnique({ where: { id: targetUserId }, include: { department: true } });
    if (targetUser) {
      // Route resignations from Managers or HR HODs to Super Admin for review
      if (targetUser.role === 'HR_HOD' || targetUser.role === 'MANAGER') {
        const superAdmin = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN', isActive: true } });
        if (superAdmin) {
          createData.managerId = superAdmin.id;
          createData.status = 'PENDING_SUPERADMIN';
        }
      } else {
        const deptHeadId = await getDepartmentHeadIdForUser({ userId: targetUserId, departmentId: targetUser.departmentId ?? null, departmentName: targetUser.departmentName ?? null });
        if (deptHeadId) {
          createData.managerId = deptHeadId;
        }
      }
    }

    const reqRecord = await prisma.resignationRequest.create({ data: createData });

    // Notify the assigned manager if possible, otherwise fall back to notifying HR admins
    if (createData.managerId) {
      const manager = await prisma.user.findUnique({ where: { id: createData.managerId } });
      const managerPosition = typeof manager?.position === 'string' ? manager.position.trim().toLowerCase() : '';
      const isHrManager = managerPosition === 'hr manager' || manager?.role === 'HR_ADMIN' || manager?.role === 'HR_HOD';
      const isSuperAdmin = manager?.role === 'SUPER_ADMIN';
      const notifyLink = isSuperAdmin ? '/super-admin/resign' : isHrManager ? '/hr-admin/requests' : '/manager/approvals';

      await prisma.notification.create({ data: { userId: createData.managerId, title: 'New resignation submitted', message: `Resignation submitted by ${targetUser?.name ?? 'an employee'}`, link: notifyLink } });
      try {
        if (manager?.email) {
          await sendEmail({
            to: manager.email,
            subject: 'New resignation submitted',
            text: `A resignation request was submitted by ${targetUser?.name ?? 'an employee'}. Review it here: ${process.env.APP_URL || 'http://localhost:3000'}${notifyLink}`,
          });
        }
      } catch (err) {
        console.error('resignation notify manager email failed', err);
      }
    } else {
      const hrUsers = await prisma.user.findMany({ where: { role: 'HR_ADMIN' } });
      for (const hr of hrUsers) {
        await prisma.notification.create({ data: { userId: hr.id, title: 'New resignation submitted', message: `Resignation submitted by ${targetUser?.name ?? session.user.name}`, link: `/hr-admin/requests` } });
      }
      try {
        const hrEmails = hrUsers.map((h) => h.email).filter(Boolean) as string[];
        if (hrEmails.length > 0) {
          await sendEmail({
            to: hrEmails,
            subject: 'New resignation submitted',
            text: `A resignation request was submitted by ${targetUser?.name ?? session.user.name}. Review it here: ${process.env.APP_URL || 'http://localhost:3000'}/hr-admin/requests`,
          });
        }
      } catch (err) {
        console.error('resignation submit email failed', err);
      }
    }

    return NextResponse.json({ success: true, data: reqRecord });
  } catch (err: any) {
    // log detailed error for debugging
    console.error('resignation submit error', err?.stack ?? err);
    const message = err instanceof Error ? err.message : 'Submission failed';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
