import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "MANAGER") return NextResponse.json({ requests: [] }, { status: 200 });

  const manager = await prisma.user.findUnique({ where: { id: session.user.id }, include: { headedDepartment: true } });
  if (!manager) return NextResponse.json({ requests: [] }, { status: 200 });

  const deptId = manager.headedDepartment?.id ?? manager.departmentId ?? null;
  const deptName = manager.departmentName ?? manager.headedDepartment?.name ?? null;

  const deptFilters: any[] = [];
  if (deptId) deptFilters.push({ user: { departmentId: deptId } });
  if (deptName) deptFilters.push({ user: { departmentName: deptName } });

  const leaveRequestFilter: any = {
    status: { in: ["PENDING", "APPROVED"] },
    AND: [
      {
        OR: [
          { managerNotes: null },
          { managerNotes: { not: { contains: "createdByManager:true" } } as any },
        ],
      },
      {
        OR: [
          ...deptFilters,
          { managerId: manager.id },
        ],
      },
    ],
  };

  const rows = await prisma.leaveRequest.findMany({ where: leaveRequestFilter, include: { user: true }, orderBy: { createdAt: 'desc' } });

  const filtered = rows.filter((r) => {
    if (!r) return false;
    if (typeof r.managerNotes === "string" && r.managerNotes.includes("createdByManager:true")) return false;
    if (r.user && (r.user.name === "Alex Lee" || r.user.email === "alex@skylark.com")) return false;
    return true;
  });

  const requests = filtered.map((r) => ({
    id: r.id,
    leaveType: r.leaveType,
    startDate: r.startDate.toISOString(),
    endDate: r.endDate.toISOString(),
    totalDays: r.totalDays,
    reason: r.reason,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
    reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
    medicalDocument: r.medicalDocument ?? null,
    user: { name: r.user.name, email: r.user.email },
  }));

  return NextResponse.json({ requests }, { status: 200 });
}
