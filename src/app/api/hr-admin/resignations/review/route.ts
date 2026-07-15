export const dynamic = "force-dynamic";

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import sendEmail from '@/lib/mailer';
import { prisma } from '@/lib/prisma';
import { isHrUser, isHrManager, isHrHeadOfDepartment } from '@/lib/session';
import { isHrDepartment } from '@/lib/departmentHelpers';

export async function POST(req: Request) {
  try {
    const session = (await getServerSession(authOptions as any)) as any;
    if (!session?.user?.id || (!(session.user.role === 'SUPER_ADMIN') && !isHrUser(session))) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const payload = await req.json();
    const { id, action } = payload as { id?: string; action?: string };
    if (!id || !action) return NextResponse.json({ success: false, message: 'Missing' }, { status: 400 });

    const resign = await prisma.resignationRequest.findUnique({ where: { id }, include: { user: true } });
    if (!resign) return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });

    const isHrManagerUser = isHrManager(session);
    const isHrHead = await isHrHeadOfDepartment(session);

    if (resign.user?.role === 'HR_ADMIN' && !isHrHead && session.user.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ success: false, message: 'Only HR Head of Department can review HR Admin resignation requests.' }, { status: 403 });
    }

    // If the resignation was submitted by an HR HOD, only Super Admin may review it.
    if (resign.user?.role === 'HR_HOD' && session.user.role !== 'SUPER_ADMIN') {
      return NextResponse.json({ success: false, message: 'Only Super Admin can review HR HOD resignation requests.' }, { status: 403 });
    }

    const pendingStatuses = ['PENDING_MANAGER', 'PENDING_SUPERADMIN'];
    if (!pendingStatuses.includes(resign.status || "")) {
      return NextResponse.json({ success: false, message: 'This resignation request has already been reviewed.' }, { status: 409 });
    }

    let newStatus = resign.status;
    if (action === 'ACKNOWLEDGE') {
      newStatus = 'HR_ACKNOWLEDGED';
    } else if (action === 'ESCALATE') {
      newStatus = 'PENDING_SUPERADMIN';
    } else if (action === 'REJECT') {
      newStatus = 'REJECTED';
    } else if (action === 'ACCEPT') {
      newStatus = 'ACCEPTED';
    } else {
      return NextResponse.json({ success: false, message: 'Unknown action' }, { status: 400 });
    }

    const updated = await prisma.resignationRequest.update({
      where: { id },
      data: { status: newStatus, reviewerId: session.user.id, reviewedAt: new Date(), hrId: session.user.id },
      include: { user: true },
    });

    // create audit log
    await prisma.auditLog.create({ data: { actorId: session.user.id, action: action || 'review', entityType: 'ResignationRequest', entityId: id, details: `Status -> ${newStatus}` } });

    // notify submitter
    await prisma.notification.create({ data: { userId: updated.userId, title: 'Resignation update', message: `Your resignation status is now ${newStatus}`, link: `/staff/leave/history` } });

    try {
      if (updated.user?.email) {
        await sendEmail({
          to: updated.user.email,
          subject: `Resignation ${newStatus.toLowerCase()}`,
          text: `Your resignation request status has changed to ${newStatus}.\n\nView the details in your portal.`,
        });
      }
    } catch (err) {
      console.error('resignation review email failed', err);
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (err) {
    console.error('hr resignation review error', err);
    return NextResponse.json({ success: false, message: 'Failed' }, { status: 500 });
  }
}
