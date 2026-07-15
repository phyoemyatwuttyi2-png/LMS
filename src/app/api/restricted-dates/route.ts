export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { areTeamNamesEquivalent, normalizeName, toDateOnlyString } from "@/lib/utils";
import { isHrAdmin } from "@/lib/session";

export async function GET() {
  const session = await getServerSession(authOptions);
  // If manager, return only their team restricted dates; if staff, return their team dates; HR may view all
  if (!session?.user) return NextResponse.json([]);

  if (session.user.role === "MANAGER") {
    const manager = await prisma.user.findUnique({ where: { id: session.user.id }, include: { headedDepartment: true } });
    const teamName = normalizeName(manager?.departmentName || manager?.headedDepartment?.name || "");
    const all = await prisma.restrictedDate.findMany({ orderBy: { date: "asc" }, include: { manager: { select: { role: true } } } });
    const restricted = all.filter((r) => {
      const restrictedTeam = normalizeName((r as any).teamName);
      return !restrictedTeam || restrictedTeam === "all" || (teamName && areTeamNamesEquivalent((r as any).teamName, teamName));
    });
    return NextResponse.json(restricted.map((r) => ({ id: r.id, date: toDateOnlyString(r.date), name: r.name, description: r.description, teamName: (r as any).teamName, priority: (r as any).priority, managerRole: r.manager?.role || null })));
  }

  if (session.user.role === "EMPLOYEE") {
    const user = await prisma.user.findUnique({ where: { id: session.user.id }, include: { department: { select: { name: true } } } });
    const teamName = normalizeName(user?.departmentName || user?.department?.name || "");
    const all = await prisma.restrictedDate.findMany({ orderBy: { date: "asc" }, include: { manager: { select: { role: true } } } });
    const restricted = all.filter((r) => {
      const restrictedTeam = normalizeName((r as any).teamName);
      return !restrictedTeam || restrictedTeam === "all" || (teamName && areTeamNamesEquivalent((r as any).teamName, teamName));
    });
    return NextResponse.json(restricted.map((r) => ({ id: r.id, date: toDateOnlyString(r.date), name: r.name, description: r.description, teamName: (r as any).teamName, priority: (r as any).priority, managerRole: r.manager?.role || null })));
  }

  // HR and others: return none for create/delete restrictions via API; HR can still view if needed
  if (isHrAdmin(session as any)) {
    // Only return restricted dates created by HR (manager-created dates should not affect HR views)
    const restricted = await prisma.restrictedDate.findMany({
      where: { managerId: null },
      orderBy: { date: "asc" },
      include: { manager: { select: { role: true } } },
    });
    return NextResponse.json(restricted.map((r) => ({ id: r.id, date: toDateOnlyString(r.date), name: r.name, description: r.description, teamName: r.teamName, priority: r.priority, managerRole: r.manager?.role || null })));
  }

  return NextResponse.json([]);
}
