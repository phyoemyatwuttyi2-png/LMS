import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { prisma } from "@/lib/prisma";
import { getApplicableLeaveTypes, parsePolicyTargetRoles } from "@/lib/leaveUtils";
import { calculateYearsOfService, normalizeEmploymentType } from "@/lib/leaveEntitlements";

export const dynamic = "force-dynamic";

const LEAVE_TYPE_LABELS: Record<string, string> = {
  ANNUAL: "Annual Leave",
  CASUAL: "Casual Leave",
  EMERGENCY: "Emergency/Casual Leave",
  MEDICAL: "Medical Leave",
  UNPAID_MEDICAL: "Unpaid Leave",
  UNPAID: "Unpaid Leave",
  MARRIAGE: "Marriage Leave",
  EXAMINATION: "Examination Leave",
  MATERNITY: "Maternity Leave",
  SOCIAL_BEREAVEMENT: "Social & Bereavement Leave",
  REPLACEMENT: "Replacement Leave",
};

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return NextResponse.json([], { status: 200 });

  const user = await prisma.user.findUnique({
    where: { email: session.user.email },
    include: { leaveBalances: true },
  });
  if (!user) return NextResponse.json([], { status: 200 });

  const empTypeNorm = normalizeEmploymentType(user.employmentType).toLowerCase();
  const restricted = empTypeNorm === "probation" || empTypeNorm === "intern";
  let applicableCodes = restricted ? ["UNPAID_MEDICAL"] : getApplicableLeaveTypes(user.employmentType);
  const hrRoles = ["HR_ADMIN", "HR_HOD", "SUPER_ADMIN"];
  const isHr = hrRoles.includes(user.role);
  if (isHr) {
    // Ensure HR roles can see internal/unpaid leave types for administrative actions
    applicableCodes = Array.from(new Set(["UNPAID", "UNPAID_MEDICAL", "ANNUAL", "CASUAL", "EMERGENCY", ...applicableCodes]));
  } else if (!restricted && !isHr && !applicableCodes.includes("ANNUAL")) {
    applicableCodes = Array.from(new Set(["ANNUAL", "CASUAL", "EMERGENCY", ...applicableCodes]));
  }
  const balanceByType = new Map(user.leaveBalances.map((b) => [b.leaveType, b]));

  const policies = await prisma.leavePolicy.findMany({ include: { leaveTypes: true }, where: { isActive: true } });
  const policyMeta: Record<string, { requiresDocument: boolean }> = {};

  for (const p of policies) {
    const targets = parsePolicyTargetRoles(p.targetRoles ?? "ALL");
    const matchesRole =
      targets.includes("ALL") ||
      targets.includes(user.role) ||
      targets.includes(user.employmentType ?? "") ||
      targets.includes(user.position ?? "");
    if (!matchesRole) continue;

    for (const t of p.leaveTypes) {
      if (!policyMeta[t.code]) {
        policyMeta[t.code] = { requiresDocument: t.requiresDocument };
      }
    }
  }

  // hide ANNUAL if the employee has served less than 1 year (except for HR roles)
  const yearsOfService = user.joinDate ? calculateYearsOfService(new Date(user.joinDate)) : 0;
  const filteredCodes = applicableCodes.filter((c) => !(c === "ANNUAL" && yearsOfService < 1 && !isHr));

  const applicable = filteredCodes.map((code) => {
    const lookupCode = code === "EMERGENCY" ? "CASUAL" : code;
    const balance = balanceByType.get(lookupCode);
    const meta = policyMeta[code];
    return {
      code,
      displayName: LEAVE_TYPE_LABELS[code] ?? code,
      maxDaysPerYear: balance?.allocatedDays ?? 0,
      remainingDays: balance?.remainingDays ?? 0,
      requiresDocument: meta?.requiresDocument ?? code === "MEDICAL",
    };
  });
  // Return employmentType alongside the list so clients can apply UI rules
  return NextResponse.json({ employmentType: user.employmentType ?? null, types: applicable });
}
