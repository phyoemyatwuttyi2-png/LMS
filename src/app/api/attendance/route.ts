import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import fs from 'fs/promises';
import path from 'path';

const prisma = new PrismaClient();

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    // 1. Initial State: Provide the active user array list for the dropdown menu
    if (!userId || userId === 'undefined' || userId.trim() === '') {
      const allUsers = await prisma.user.findMany({
        where: { isActive: true },
        select: { id: true, name: true, email: true },
        orderBy: { name: 'asc' }
      });
      return NextResponse.json(allUsers);
    }

    // 2. Focused Action State: Find specific clocking histories matching the selection
    const record = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, basicSalary: true },
    });

    // try load persisted attendance from data/attendance/{userId}.json
    try {
      const attendancePath = path.join(process.cwd(), 'data', 'attendance', `${userId}.json`);
      const raw = await fs.readFile(attendancePath, 'utf8');
      const attendance = JSON.parse(raw || '[]');
      return NextResponse.json({ ...(record || { id: userId, name: 'Employee Profile' } as any), attendance });
    } catch (e) {
      return NextResponse.json(record || { id: userId, name: 'Employee Profile', attendance: [] } as any);
    }
  } catch (error: any) {
    console.error("❌ BACKEND ATTENDANCE LINKING BREAKAGE:", error.message);
    return NextResponse.json({ error: 'Database context linking broken' }, { status: 500 });
  }
}