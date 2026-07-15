import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { resolveSessionUserId } from "@/lib/session";
import { getApplicableLeaveTypes } from "@/lib/leaveEntitlements";
import { getUnpaidLeaveUsageByMonth } from "@/lib/leaveUtils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = (await getServerSession(authOptions as any)) as any;
    const userId = await resolveSessionUserId(session);
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { employmentType: true } });
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    const applicableTypes = getApplicableLeaveTypes(user.employmentType);
    const balances = await prisma.leaveBalance.findMany({ where: { userId, leaveType: { in: applicableTypes } } });

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const unpaidUsage = await getUnpaidLeaveUsageByMonth(userId, monthStart, monthEnd, ["APPROVED"]);
    const monthKey = `${monthStart.getFullYear()}-${String(monthStart.getMonth() + 1).padStart(2, "0")}`;

    const normalizedBalances = balances.map((balance) => {
      const normalizedType = balance.leaveType?.toUpperCase();
      if (normalizedType === "UNPAID_MEDICAL" || normalizedType === "UNPAID") {
        const usedDays = unpaidUsage[monthKey] ?? 0;
        const monthlyLimit = 30;
        return {
          ...balance,
          usedDays,
          remainingDays: Math.max(0, monthlyLimit - usedDays),
        };
      }
      return balance;
    });

    return NextResponse.json(normalizedBalances);
  } catch (err) {
    console.error("[api/leave/my-balances]", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

