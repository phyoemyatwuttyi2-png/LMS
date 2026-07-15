import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { isHrUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = (await getServerSession(authOptions as any)) as any;
    if (!session?.user || !isHrUser(session)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const requests = await prisma.leaveRequest.findMany({
      where: { status: "APPROVED" },
      include: { user: true },
      orderBy: { createdAt: "desc" },
    });

    // load approver users for reviewedBy ids
    const reviewerIds = Array.from(
      new Set(requests.map((r) => r.reviewedBy).filter((id): id is string => Boolean(id))),
    );
    const reviewers = await prisma.user.findMany({ where: { id: { in: reviewerIds } }, select: { id: true, name: true } });
    const reviewerById = new Map(reviewers.map((u) => [u.id, { id: u.id, name: u.name }]));

    const out = requests.map((r) => ({
      id: r.id,
      user: { id: r.user.id, name: r.user.name, email: r.user.email },
      leaveType: r.leaveType,
      startDate: r.startDate,
      endDate: r.endDate,
      totalDays: r.totalDays,
      reason: r.reason,
      status: r.status,
      createdAt: r.createdAt,
      approver: r.reviewedBy ? reviewerById.get(r.reviewedBy) ?? null : null,
    }));

    return NextResponse.json(out);
  } catch (err) {
    console.error("[hr-admin/leave/approved]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
