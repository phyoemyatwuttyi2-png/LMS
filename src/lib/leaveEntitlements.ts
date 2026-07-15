import type { LeaveTypeCode } from "@/lib/enums";
import type { Prisma } from "@prisma/client";

export type LeaveEntitlementInput = {
  joinDate: Date | null;
  employmentType: string | null;
  childbirthCount?: number;
  referenceDate?: Date;
};

export const PERMANENT_EMPLOYMENT = "Permanent";
export const CONTRACT_EMPLOYMENT = "Contract";
export const INTERN_EMPLOYMENT = "Intern";
export const PROBATION_EMPLOYMENT = "Probation";

export const ALL_LEAVE_TYPES: LeaveTypeCode[] = [
  "ANNUAL",
  "CASUAL",
  "MEDICAL",
  "UNPAID_MEDICAL",
  "MARRIAGE",
  "EXAMINATION",
  "MATERNITY",
  "SOCIAL_BEREAVEMENT",
  "REPLACEMENT",
];

export function isProbationOrInternEmployment(employmentType: string | null | undefined) {
  const normalized = normalizeEmploymentType(employmentType).toLowerCase();
  return normalized === INTERN_EMPLOYMENT.toLowerCase() || normalized === PROBATION_EMPLOYMENT.toLowerCase();
}

export function normalizeEmploymentType(employmentType: string | null | undefined) {
  return (employmentType ?? "").trim();
}

export function isPermanentEmployee(employmentType: string | null | undefined) {
  return normalizeEmploymentType(employmentType).toLowerCase() === PERMANENT_EMPLOYMENT.toLowerCase();
}

export function isEligibleForNonAnnualLeave(employmentType: string | null | undefined) {
  // Only Permanent employees are eligible for annual and casual leave benefits.
  // Other fixed leave types may still apply for contract staff, while probation/intern are restricted to unpaid medical only.
  return isPermanentEmployee(employmentType);
}

export function getApplicableLeaveTypes(employmentType: string | null | undefined): LeaveTypeCode[] {
  if (isProbationOrInternEmployment(employmentType)) {
    return ["UNPAID_MEDICAL"];
  }

  // Updated rule: only Permanent employees receive annual and casual leave entitlements.
  // Other fixed leave types should still be available for non-permanent staff where policy permits.
  const common: LeaveTypeCode[] = [
    "MEDICAL",
    "UNPAID_MEDICAL",
    "REPLACEMENT",
    // legacy types removed
    "MARRIAGE",
    "EXAMINATION",
    "MATERNITY",
    "SOCIAL_BEREAVEMENT",
  ];

  if (!isPermanentEmployee(employmentType)) {
    return common;
  }

  return ["ANNUAL", "CASUAL", "EMERGENCY", ...common];
}

export function calculateYearsOfService(joinDate: Date, referenceDate = new Date()) {
  const start = new Date(joinDate);
  const end = new Date(referenceDate);
  let years = end.getFullYear() - start.getFullYear();
  if (
    end.getMonth() < start.getMonth() ||
    (end.getMonth() === start.getMonth() && end.getDate() < start.getDate())
  ) {
    years -= 1;
  }
  return Math.max(years, 0);
}

/** Rule 1: Annual leave by years of service (dynamic from join date). */
export function calculateAnnualLeaveEntitlement(joinDate: Date, referenceDate = new Date()) {
  const years = calculateYearsOfService(joinDate, referenceDate);
  if (years < 1) return 0;
  // 1 year to less than 3 years = 10 days
  if (years >= 1 && years < 3) return 10;
  // keep 3 years at 10 days (explicit)
  if (years === 3) return 10;
  if (years === 4) return 11;
  if (years === 5) return 12;
  if (years === 6) return 13;
  if (years === 7) return 14;
  if (years === 8) return 15;
  // 9 years and above = 16 days
  if (years >= 9) return 16;
  // Fallback
  return 10;
}

/** Rule 2: Casual leave is exactly 50% of annual leave. */
export function calculateCasualLeaveEntitlement(joinDate: Date, referenceDate = new Date()) {
  const annual = calculateAnnualLeaveEntitlement(joinDate, referenceDate);
  return annual > 0 ? roundToHalfDay(annual / 2) : 0;
}

/** Round a numeric day value to the nearest half-day (0.5) */
export function roundToHalfDay(value: number) {
  return Math.round(value * 2) / 2;
}

export function getDeductionLeaveType(leaveType: string): LeaveTypeCode {
  if (leaveType === "EMERGENCY") return "CASUAL";
  if (leaveType === "UNPAID") return "UNPAID_MEDICAL";
  return leaveType as LeaveTypeCode;
}

export function getLeaveTypesForBalance(leaveType: string): LeaveTypeCode[] {
  const deductionType = getDeductionLeaveType(leaveType);
  if (deductionType === "CASUAL") return ["CASUAL", "EMERGENCY"];
  return [deductionType];
}

export function getLeaveTypeDisplayName(leaveType: string | null | undefined) {
  const code = (leaveType ?? "").toString().trim().toUpperCase();
  switch (code) {
    case "ANNUAL":
      return "Annual Leave";
    case "CASUAL":
      return "Casual Leave";
    case "EMERGENCY":
      return "Emergency/Casual Leave";
    case "MEDICAL":
      return "Medical Leave";
    case "UNPAID_MEDICAL":
      return "Unpaid Leave";
    case "MARRIAGE":
      return "Marriage Leave";
    case "EXAMINATION":
      return "Examination Leave";
    case "MATERNITY":
      return "Maternity Leave";
    case "SOCIAL_BEREAVEMENT":
      return "Social & Bereavement Leave";
    case "REPLACEMENT":
      return "Replacement Leave";
    default:
      return code ? code.replace(/_/g, " ").replace(/\b\w/g, (chr) => chr.toUpperCase()) : "";
  }
}

export function calculateMedicalLeaveLimit() {
  return 10;
}

export function calculateExtendedMedicalLeaveLimit() {
  return 30;
}

export function calculateMarriageLeaveEntitlement() {
  return 3;
}

export function calculateExaminationLeaveEntitlement() {
  return 5;
}

export function calculateMaternityLeaveEntitlement() {
  return 56;
}

export function isMaternityLeavePaid(existingChildbirthCount: number) {
  return existingChildbirthCount < 2;
}

export function calculateBereavementLeaveEntitlement() {
  return 3;
}

export type PositionLeaveEntitlement = {
  positionName: string;
  annualLeaveLimit: number;
  casualLeaveLimit: number;
};

export function getPositionLeaveEntitlement(
  position: string | null | undefined,
  joinDate: Date | null = null,
  employmentType: string | null | undefined = null
): PositionLeaveEntitlement {
  const normalized = (position ?? "").trim().toLowerCase();
  const positionMap: Record<string, Omit<PositionLeaveEntitlement, "positionName">> = {
    ceo: { annualLeaveLimit: 30, casualLeaveLimit: 15 },
    director: { annualLeaveLimit: 26, casualLeaveLimit: 13 },
    manager: { annualLeaveLimit: 22, casualLeaveLimit: 11 },
    "hr administrator": { annualLeaveLimit: 20, casualLeaveLimit: 10 },
    "senior staff": { annualLeaveLimit: 18, casualLeaveLimit: 9 },
    staff: { annualLeaveLimit: 14, casualLeaveLimit: 7 },
    intern: { annualLeaveLimit: 5, casualLeaveLimit: 2.5 },
  };

  if (normalized && Object.prototype.hasOwnProperty.call(positionMap, normalized)) {
    const limits = positionMap[normalized];
    return { positionName: position?.trim() || "Staff", ...limits };
  }

  // For non-permanent employment types (Contract, Intern), no annual/casual leave entitlement
  const isPermanent = normalizeEmploymentType(employmentType) === PERMANENT_EMPLOYMENT;

  const annualLeaveLimit = isPermanent && joinDate ? calculateAnnualLeaveEntitlement(joinDate) : 0;
  const casualLeaveLimit = isPermanent && joinDate ? calculateCasualLeaveEntitlement(joinDate) : 0;

  return {
    positionName: position?.trim() || "Staff",
    annualLeaveLimit,
    casualLeaveLimit,
  };
}

export function computeAllocatedDays(leaveType: LeaveTypeCode, input: LeaveEntitlementInput): number {
  const referenceDate = input.referenceDate ?? new Date();
  const applicable = getApplicableLeaveTypes(input.employmentType);

  if (!applicable.includes(leaveType)) return 0;

  switch (leaveType) {
    case "ANNUAL":
      return input.joinDate ? calculateAnnualLeaveEntitlement(input.joinDate, referenceDate) : 0;
    case "CASUAL":
      return input.joinDate ? calculateCasualLeaveEntitlement(input.joinDate, referenceDate) : 0;
    case "MEDICAL":
      return calculateMedicalLeaveLimit();
    // Paternity and Replacement leave types removed from standard policy set
    case "UNPAID_MEDICAL":
      return calculateExtendedMedicalLeaveLimit();
    case "REPLACEMENT":
      return 0;
    case "MARRIAGE":
      return calculateMarriageLeaveEntitlement();
    case "EXAMINATION":
      return calculateExaminationLeaveEntitlement();
    case "MATERNITY":
      return calculateMaternityLeaveEntitlement();
    case "SOCIAL_BEREAVEMENT":
      return calculateBereavementLeaveEntitlement();
    default:
      return 0;
  }
}

export function computeAllEntitlements(input: LeaveEntitlementInput): Record<LeaveTypeCode, number> {
  const entitlements = {} as Record<LeaveTypeCode, number>;
  for (const leaveType of ALL_LEAVE_TYPES) {
    entitlements[leaveType] = computeAllocatedDays(leaveType, input);
  }
  return entitlements;
}

export function normalizePolicyTargetRole(value: string) {
  const normalized = value.trim().toUpperCase();
  if (normalized === "HR") return "HR_ADMIN";
  if (normalized === "SUPERADMIN") return "SUPER_ADMIN";
  return normalized;
}

export function parsePolicyTargetRoles(raw: string | null | undefined) {
  if (!raw) return ["ALL"];
  let roles: string[] = [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) roles = parsed.map((item) => String(item).trim()).filter(Boolean);
    else roles = [String(parsed).trim()].filter(Boolean);
  } catch {
    roles = raw.split(",").map((value) => value.trim()).filter(Boolean);
  }
  const normalized = roles.map(normalizePolicyTargetRole).filter(Boolean);
  return normalized.length > 0 ? normalized : ["ALL"];
}

export function requiresMedicalCertificate(leaveType: LeaveTypeCode) {
  return leaveType === "MEDICAL";
}

export function resolveMaternityFlags(existingChildbirthCount: number) {
  const childbirthNumber = existingChildbirthCount + 1;
  return {
    childbirthNumber,
    isUnpaid: !isMaternityLeavePaid(existingChildbirthCount),
  };
}

type PrismaTx = Prisma.TransactionClient;

export async function syncLeaveBalancesForUser(
  tx: PrismaTx,
  userId: string,
  input: LeaveEntitlementInput
) {
  // Attempt to find an active policy that applies to this user (role match or ALL)
  const user = await tx.user.findUnique({ where: { id: userId } });
  let applicablePolicy: (Prisma.LeavePolicyGetPayload<{ include: { leaveTypes: true } }> | null) = null;
  try {
    const activePolicies = await tx.leavePolicy.findMany({ where: { isActive: true }, include: { leaveTypes: true }, orderBy: { createdAt: 'desc' } });
    if (activePolicies.length > 0) {
      // pick first policy that targets ALL or includes the user's role
      for (const p of activePolicies) {
        const targets = parsePolicyTargetRoles(p.targetRoles ?? 'ALL');
        if (targets.includes('ALL')) {
          applicablePolicy = p;
          break;
        }
        if (user?.role && targets.includes(normalizePolicyTargetRole(user.role))) {
          applicablePolicy = p;
          break;
        }
      }
    }
  } catch (err) {
    // best-effort: fallback to no policy
    console.error('Failed to load active leave policies:', err);
    applicablePolicy = null;
  }

  const existingBalances = await tx.leaveBalance.findMany({ where: { userId } });
  const existingByType = new Map(existingBalances.map((b) => [b.leaveType, b]));
  const isPermanent = isPermanentEmployee(input.employmentType);
  const applicableTypes = getApplicableLeaveTypes(input.employmentType);

  for (const leaveType of ALL_LEAVE_TYPES) {
    const existing = existingByType.get(leaveType);
    if (!applicableTypes.includes(leaveType)) {
      if (existing) {
        await tx.leaveBalance.delete({ where: { id: existing.id } });
      }
      continue;
    }

    let allocatedDays = 0;

    if (applicablePolicy) {
      const cfg = (applicablePolicy.leaveTypes || []).find((lt) => lt.code === leaveType);
      // Special handling for annual leave: if policy provides service-period mappings, use them
      if (leaveType === 'ANNUAL') {
        // read explicit fields added to schema: annualY1_3, annualY4, annualY5, annualY6, annualY7plus
        if (input.joinDate) {
          const years = calculateYearsOfService(input.joinDate, input.referenceDate ?? new Date());
          if (years < 1) {
            allocatedDays = 0;
          } else if (years >= 1 && years <= 3) {
            allocatedDays = Number((applicablePolicy as any).annualY1_3 ?? cfg?.maxDaysPerYear ?? calculateAnnualLeaveEntitlement(input.joinDate, input.referenceDate ?? new Date()));
          } else if (years === 4) {
            allocatedDays = Number((applicablePolicy as any).annualY4 ?? cfg?.maxDaysPerYear ?? calculateAnnualLeaveEntitlement(input.joinDate, input.referenceDate ?? new Date()));
          } else if (years === 5) {
            allocatedDays = Number((applicablePolicy as any).annualY5 ?? cfg?.maxDaysPerYear ?? calculateAnnualLeaveEntitlement(input.joinDate, input.referenceDate ?? new Date()));
          } else if (years === 6) {
            allocatedDays = Number((applicablePolicy as any).annualY6 ?? cfg?.maxDaysPerYear ?? calculateAnnualLeaveEntitlement(input.joinDate, input.referenceDate ?? new Date()));
          } else {
            // 7 years and above
            allocatedDays = Number((applicablePolicy as any).annualY7plus ?? cfg?.maxDaysPerYear ?? calculateAnnualLeaveEntitlement(input.joinDate, input.referenceDate ?? new Date()));
          }
        } else if (cfg && Number.isFinite(cfg.maxDaysPerYear) && cfg.maxDaysPerYear > 0) {
          allocatedDays = cfg.maxDaysPerYear;
        } else {
          allocatedDays = computeAllocatedDays(leaveType as any, input);
        }
      } else {
        if (cfg && Number.isFinite(cfg.maxDaysPerYear) && cfg.maxDaysPerYear > 0) {
          // Use policy-configured value for non-annual types
          allocatedDays = cfg.maxDaysPerYear;
        } else {
          allocatedDays = computeAllocatedDays(leaveType as any, input);
        }
      }
    } else {
      // No active policy: use default computed entitlements
      allocatedDays = computeAllocatedDays(leaveType as any, input);
    }

    if (leaveType === "REPLACEMENT") {
      if (existing) {
        const replacementRemaining = Math.max(0, existing.allocatedDays + existing.carriedForward - existing.usedDays);
        await tx.leaveBalance.update({
          where: { id: existing.id },
          data: { remainingDays: replacementRemaining },
        });
      }
      continue;
    }

    const usedDays = existing?.usedDays ?? 0;
    const carriedForward = existing?.carriedForward ?? 0;
    const remainingDays = Math.max(0, allocatedDays + carriedForward - usedDays);

    if (leaveType === "ANNUAL" && !isPermanent) {
      // Ensure permanent HR roles still keep an annual leave balance record if they are eligible in the future.
      // For non-permanent employees, annual is not granted and existing balance may be removed.
      if (!existing) {
        continue;
      }
    }

    if (allocatedDays <= 0) {
      if (existing) {
        if (leaveType === "ANNUAL" && isPermanent) {
          await tx.leaveBalance.update({
            where: { id: existing.id },
            data: { allocatedDays, remainingDays },
          });
          continue;
        }

        await tx.leaveBalance.delete({ where: { id: existing.id } });
        continue;
      }

      if (leaveType === "ANNUAL" && isPermanent) {
        await tx.leaveBalance.create({
          data: {
            userId,
            leaveType,
            allocatedDays,
            usedDays: 0,
            remainingDays: 0,
            carriedForward: 0,
          },
        });
      }
      continue;
    }

    if (existing) {
      await tx.leaveBalance.update({
        where: { id: existing.id },
        data: { allocatedDays, remainingDays },
      });
    } else {
      await tx.leaveBalance.create({
        data: {
          userId,
          leaveType,
          allocatedDays,
          usedDays: 0,
          remainingDays: allocatedDays,
          carriedForward: 0,
        },
      });
    }
  }
}
