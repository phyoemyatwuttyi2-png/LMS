export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

  const { id } = params;
  const item = await prisma.notification.findUnique({ where: { id } });
  if (!item || item.userId !== user.id) return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });

  return NextResponse.json({ success: true, data: item });
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  // mark as read
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { email: session.user.email } });
  if (!user) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

  const { id } = params;
  const item = await prisma.notification.findUnique({ where: { id } });
  if (!item || item.userId !== user.id) return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });

  const updated = await prisma.notification.update({ where: { id }, data: { isRead: true } });
  return NextResponse.json({ success: true, data: updated });
}
