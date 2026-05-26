import { NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { calculateBusinessDays } from '@/src/lib/leaveUtils';

// Prisma singleton (same pattern as elsewhere)
let prisma: PrismaClient;
if (process.env.NODE_ENV === 'production') {
  prisma = new PrismaClient();
} else {
  const globalAny: any = global;
  if (!globalAny.__prisma) {
    globalAny.__prisma = new PrismaClient();
  }
  prisma = globalAny.__prisma;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const start = searchParams.get('start');
  const end = searchParams.get('end');
  const half = searchParams.get('half') === 'true';

  if (!start || !end) {
    return NextResponse.json({ error: 'Missing start or end date' }, { status: 400 });
  }

  const startDate = new Date(start);
  const endDate = new Date(end);

  try {
    const days = await calculateBusinessDays(startDate, endDate, half, prisma);
    return NextResponse.json({ days });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 400 });
  }
}
