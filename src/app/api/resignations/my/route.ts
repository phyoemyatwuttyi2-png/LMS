export const dynamic = "force-dynamic";

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request) {
  try {
    const session = (await getServerSession(authOptions as any)) as any;
    if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const url = new URL(req.url);
    const userId = url.searchParams.get('userId');

    // if userId provided, allow only managers to view their direct reports or admins
    let targetId = session.user.id;
    if (userId) {
      const actor = await prisma.user.findUnique({ where: { id: session.user.id }, include: { department: true } });
      if (actor?.role === 'MANAGER') {
        const target = await prisma.user.findUnique({ where: { id: userId }, include: { department: true } });
        const isDirectReport = target && target.departmentId && actor.department && target.departmentId === actor.department.id;
        if (!isDirectReport) return NextResponse.json({ success: false, message: 'Not authorized' }, { status: 403 });
        targetId = userId;
      } else if (actor?.role === 'HR_ADMIN' || actor?.role === 'SUPER_ADMIN' || (typeof actor?.position === 'string' && actor.position.trim().toLowerCase() === 'hr manager')) {
        targetId = userId;
      } else {
        return NextResponse.json({ success: false, message: 'Not authorized' }, { status: 403 });
      }
    }

    const records = await prisma.resignationRequest.findMany({ where: { userId: targetId }, include: { user: true, hr: true }, orderBy: { createdAt: 'desc' } });
    return NextResponse.json({ success: true, data: records });
  } catch (err) {
    console.error('resignations/my error', err);
    return NextResponse.json({ success: false, message: 'Failed' }, { status: 500 });
  }
}
