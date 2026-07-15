export const dynamic = "force-dynamic";

import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const fd = await req.formData();
    const file = fd.get('file') as unknown as File | null;
    if (!file || typeof (file as any).arrayBuffer !== 'function') {
      return NextResponse.json({ success: false, message: 'No file' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'profiles');
    await fs.mkdir(uploadsDir, { recursive: true });

    const safeName = `${session.user.id}-${Date.now()}-${(file as any).name || 'photo'}`.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    const filePath = path.join(uploadsDir, safeName);
    await fs.writeFile(filePath, buffer);

    const publicPath = `/uploads/profiles/${safeName}`;

    await prisma.user.update({ where: { id: session.user.id }, data: { profilePhoto: publicPath } });

    return NextResponse.json({ success: true, path: publicPath });
  } catch (err) {
    console.error('profile upload error', err);
    return NextResponse.json({ success: false, message: 'Upload failed' }, { status: 500 });
  }
}
