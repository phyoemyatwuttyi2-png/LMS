export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user || session.user.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Unauthorized" }, { status: 403 });

  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get("page") || "1"));
  const pageSize = Math.max(1, Number(url.searchParams.get("pageSize") || "20"));
  const status = url.searchParams.get("status") || undefined;
  const q = url.searchParams.get("q") || undefined;

  const where: any = {
    AND: [
      { managerId: { not: null } },
      { manager: { role: { in: ["MANAGER", "SUPER_ADMIN"] } } },
      // Show requests submitted by Managers and HR Heads of Department
      { user: { role: { in: ["MANAGER", "HR_HOD"] } } },
    ],
  };

  if (status) where.AND.push({ status });
  if (q) {
    where.AND.push({
      OR: [
        { user: { name: { contains: q, mode: "insensitive" } } },
        { leaveType: { contains: q, mode: "insensitive" } },
      ],
    });
  }

  const total = await prisma.leaveRequest.count({ where });
  const requests = await prisma.leaveRequest.findMany({
    where,
    include: { user: true, manager: true },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * pageSize,
    take: pageSize,
  });

  return NextResponse.json({ data: requests, total, page, pageSize });
}
