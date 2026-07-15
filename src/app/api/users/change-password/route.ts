export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { compare, hash } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";

export async function POST(req: Request) {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { currentPassword, newPassword } = body;
  if (!newPassword || newPassword.length < 8) {
    return NextResponse.json({ error: "New password must be at least 8 characters" }, { status: 400 });
  }

  const user = (await prisma.user.findUnique({ where: { id: session.user.id } })) as any;
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  // If user mustChangePassword is true, allow changing password without providing the
  // current password (useful when the user forgot a temporary password). If a
  // currentPassword is supplied, validate it; otherwise skip validation. For
  // normal password changes, require current password verification.
  if (user.mustChangePassword) {
    if (currentPassword) {
      const ok = await compare(currentPassword, user.passwordHash);
      if (!ok) return NextResponse.json({ error: "Current password is incorrect" }, { status: 403 });
    }
  } else {
    // For normal password change, require current password validation
    if (!currentPassword) return NextResponse.json({ error: "Current password required" }, { status: 400 });
    const ok = await compare(currentPassword, user.passwordHash);
    if (!ok) return NextResponse.json({ error: "Current password is incorrect" }, { status: 403 });
  }

  const newHash = await hash(newPassword, 12);
  await prisma.user.update({ where: { id: user.id }, data: ({ passwordHash: newHash, mustChangePassword: false } as any) });

  return NextResponse.json({ success: true });
}
