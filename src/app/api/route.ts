import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    // 1. Initial configuration payload delivery
    if (!userId || userId === 'undefined' || userId.trim() === '') {
      const allUsers = await prisma.user.findMany({
        where: { isActive: true },
        select: { id: true, name: true, email: true },
        orderBy: { name: 'asc' }
      });
      return NextResponse.json(allUsers);
    }

    // 2. Focused chronological check-in queries
    const record = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true },
    });

    return NextResponse.json(record || { id: userId, name: 'Employee Profile', attendance: [] } as any);
  } catch (error: any) {
    console.error("❌ BACKEND ERROR:", error.message);
    return NextResponse.json({ error: 'Database context linking broken' }, { status: 500 });
  }
}