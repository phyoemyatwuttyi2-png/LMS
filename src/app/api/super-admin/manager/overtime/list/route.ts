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

  // Include overtime records that were submitted by managers or HR HOD users
  const where: any = { AND: [{ managerId: { not: "" } as any }, { user: { role: { in: ['MANAGER', 'HR_HOD'] } } }] };
  if (status) where.AND.push({ status });
  if (q) {
    where.AND.push({ OR: [{ user: { name: { contains: q, mode: "insensitive" } } }] });
  }

  const total = await prisma.overtimeSchedule.count({ where });
  const items = await prisma.overtimeSchedule.findMany({ where, include: { user: true, manager: true }, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize });
  return NextResponse.json({ data: items, total, page, pageSize });
}
