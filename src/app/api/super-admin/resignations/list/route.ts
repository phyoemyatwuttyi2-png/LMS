export const dynamic = "force-dynamic";

import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';

export async function GET(req: Request) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 403 });
  }

  const url = new URL(req.url);
  const status = url.searchParams.get('status') || undefined;
  const q = url.searchParams.get('q') || undefined;

  const where: any = {
    user: {
      role: { in: ['MANAGER', 'HR_HOD'] },
    },
  };

  if (status) {
    where.status = status;
  }

  if (q) {
    where.OR = [
      { user: { name: { contains: q, mode: 'insensitive' } } },
      { user: { employeeId: { contains: q, mode: 'insensitive' } } },
      { reason: { contains: q, mode: 'insensitive' } },
    ];
  }

  const resignations = await prisma.resignationRequest.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      user: true,
      manager: true,
    },
  });

  return NextResponse.json({ success: true, data: resignations });
}
