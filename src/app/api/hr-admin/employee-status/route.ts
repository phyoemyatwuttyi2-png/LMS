import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHrAdmin } from "@/lib/session";

export async function POST(req: NextRequest) {
  try {
    await requireHrAdmin();
    const body = await req.json();
    const { userId, isActive } = body as { userId: string; isActive: boolean };

    if (!userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    // Prevent HR admins from toggling HR admin accounts or their own status
    const session = await requireHrAdmin();
    if (user.role === "HR_ADMIN") {
      return NextResponse.json({ error: "Cannot change status of HR admin accounts" }, { status: 403 });
    }
    if (user.id === session.user.id) {
      return NextResponse.json({ error: "Cannot change your own status" }, { status: 403 });
    }

    const status = isActive ? "ACTIVE" : "TERMINATED";
    await prisma.user.update({ where: { id: userId }, data: { isActive, status } });

    await prisma.employeeRecord.updateMany({ where: { employeeId: user.employeeId }, data: { isActive, status } });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Unauthorized or invalid request" }, { status: 401 });
  }
}
