export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (session.user.role !== "MANAGER") return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const actor = await prisma.user.findUnique({ where: { email: session.user.email }, include: { headedDepartment: true } });
  if (!actor) return NextResponse.json({ error: "Manager not found" }, { status: 404 });

  const deptId = actor.headedDepartment?.id ?? actor.departmentId ?? null;
  const deptName = actor.departmentName ?? actor.headedDepartment?.name ?? null;

  const deptFilters: any[] = [];
  if (deptId) deptFilters.push({ user: { departmentId: deptId } });
  if (deptName) deptFilters.push({ user: { departmentName: deptName } });

  const where: any = {
    AND: [
      {
        OR: [...deptFilters, { managerId: actor.id }],
      },
      {
        status: { in: ["PENDING", "APPROVED"] },
      },
    ],
  };

  const leaves = await prisma.leaveRequest.findMany({
    where,
    include: { user: true },
    orderBy: { startDate: "asc" },
  });

  const payload = leaves.map((l) => ({
    id: l.id,
    userId: l.userId,
    userName: l.user?.name ?? null,
    leaveType: l.leaveType,
    status: l.status,
    startDate: l.startDate.toISOString(),
    endDate: l.endDate.toISOString(),
    totalDays: l.totalDays,
  }));

  return NextResponse.json({ success: true, data: payload });
}
