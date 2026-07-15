import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { resolveSessionUserId } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userId = await resolveSessionUserId(session as any);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const requests = await prisma.leaveRequest.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        leaveType: true,
        startDate: true,
        endDate: true,
        totalDays: true,
        reason: true,
        status: true,
        managerNotes: true,
        rejectionReason: true,
        rejectionRemarks: true,
        createdAt: true,
        manager: { select: { id: true, name: true } },
        reviewedBy: true,
        reviewedAt: true,
      },
    });

    return NextResponse.json(requests);
  } catch (error) {
    console.error("[my-history] error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
