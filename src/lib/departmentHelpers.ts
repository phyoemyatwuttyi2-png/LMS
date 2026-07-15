import { prisma } from "@/lib/prisma";

const STOP_WORDS = new Set(["department", "dept", "human", "resources", "hr", "admin", "and", "the", "of", "&", "&"]);

function normalizeDepartmentName(name?: string | null) {
  if (!name) return null;
  return name.trim().replace(/\s+/g, " ");
}

export function isHrDepartment(departmentName?: string | null) {
  const normalized = normalizeDepartmentName(departmentName)?.toLowerCase() || "";
  return /\b(hr|human resources|human resource|office administration|office admin)\b/.test(normalized);
}

function toAcronym(name: string) {
  return name
    .split(/\s+/)
    .filter((part) => part.length > 0 && !STOP_WORDS.has(part.toLowerCase()))
    .map((part) => part[0].toUpperCase())
    .join("");
}

async function findDepartmentByFuzzyName(departmentName?: string | null) {
  const normalized = normalizeDepartmentName(departmentName);
  if (!normalized) return null;

  const normalizedLower = normalized.toLowerCase();

  const exact = await prisma.department.findFirst({
    where: { name: normalizedLower },
    select: { id: true, headId: true },
  });
  if (exact) return exact;

  const codeMatch = await prisma.department.findFirst({
    where: { code: normalizedLower },
    select: { id: true, headId: true },
  });
  if (codeMatch) return codeMatch;

  const acronym = toAcronym(normalized);
  if (acronym.length > 1) {
    const acronymMatch = await prisma.department.findFirst({
      where: { name: { contains: acronym } },
      select: { id: true, headId: true },
    });
    if (acronymMatch) return acronymMatch;
  }

  const tokens = normalized
    .toLowerCase()
    .match(/\w+/g)
    ?.filter((token) => !STOP_WORDS.has(token))
    .slice(0, 4);
  if (!tokens || tokens.length === 0) return null;

  return prisma.department.findFirst({
    where: {
      AND: tokens.map((token) => ({
        name: { contains: token },
      })),
    },
    select: { id: true, headId: true },
  });
}

async function findManagerByDepartmentFields(departmentId?: string | null, departmentName?: string | null) {
  if (departmentId) {
    const managerById = await prisma.user.findFirst({
      where: { role: "MANAGER", departmentId },
      orderBy: { createdAt: "asc" },
    });
    if (managerById?.id) return managerById.id;
  }

  const normalized = normalizeDepartmentName(departmentName);
  if (!normalized) return null;

  const managerExact = await prisma.user.findFirst({
    where: {
      role: "MANAGER",
      departmentName: normalized,
    },
    orderBy: { createdAt: "asc" },
  });
  if (managerExact?.id) return managerExact.id;

  const codeMatch = await prisma.user.findFirst({
    where: {
      role: "MANAGER",
      departmentName: normalized,
    },
    orderBy: { createdAt: "asc" },
  });
  if (codeMatch?.id) return codeMatch.id;

  const acronym = toAcronym(normalized);
  if (acronym.length > 1) {
    const managerAcronym = await prisma.user.findFirst({
      where: {
        role: "MANAGER",
        departmentName: { contains: acronym },
      },
      orderBy: { createdAt: "asc" },
    });
    if (managerAcronym?.id) return managerAcronym.id;
  }

  const tokens = normalized
    .toLowerCase()
    .match(/\w+/g)
    ?.filter((token) => !STOP_WORDS.has(token))
    .slice(0, 4);
  if (tokens && tokens.length > 0) {
    const managerFuzzy = await prisma.user.findFirst({
      where: {
        role: "MANAGER",
        AND: tokens.map((token) => ({
          departmentName: { contains: token },
        })),
      },
      orderBy: { createdAt: "asc" },
    });
    if (managerFuzzy?.id) return managerFuzzy.id;
  }

  return null;
}

// Fallback: try to find an HR manager by position/role within the department
export async function findHrManagerForDepartment(options: { departmentId?: string | null; departmentName?: string | null }) {
  const normalizedDepartmentName = normalizeDepartmentName(options.departmentName);

  // First try by departmentId
  if (options.departmentId) {
    const hrByDept = await prisma.user.findFirst({
      where: {
        departmentId: options.departmentId,
        OR: [
          { position: { contains: "hr manager" } },
          { AND: [{ position: { contains: "hr" } }, { role: "MANAGER" }] },
          { role: "HR_ADMIN" },
        ],
      },
      orderBy: { createdAt: "asc" },
    });
    if (hrByDept?.id) return hrByDept.id;
  }

  // Next try by departmentName
  if (normalizedDepartmentName) {
    const hrByName = await prisma.user.findFirst({
      where: {
        departmentName: { contains: normalizedDepartmentName },
        OR: [
          { position: { contains: "hr manager" } },
          { AND: [{ position: { contains: "hr" } }, { role: "MANAGER" }] },
          { role: "HR_ADMIN" },
        ],
      },
      orderBy: { createdAt: "asc" },
    });
    if (hrByName?.id) return hrByName.id;
  }

  return null;
}

export async function getDepartmentHeadIdForUser(options: {
  departmentId?: string | null;
  departmentName?: string | null;
  userId?: string | null;
}) {
  const normalizedDepartmentName = normalizeDepartmentName(options.departmentName);

  if (options.userId) {
    const user = await prisma.user.findUnique({
      where: { id: options.userId },
      include: { department: true },
    });
    if (user?.department?.headId) return user.department.headId;

    if (user?.departmentId) {
      const department = await prisma.department.findUnique({
        where: { id: user.departmentId },
        select: { headId: true },
      });
      if (department?.headId) return department.headId;

      const managerFallback = await findManagerByDepartmentFields(user.departmentId, user.departmentName);
      if (managerFallback) return managerFallback;
    }

    if (user?.departmentName) {
      const department = await findDepartmentByFuzzyName(user.departmentName);
      if (department?.headId) return department.headId;

      const managerFallback = await findManagerByDepartmentFields(user.departmentId, user.departmentName);
      if (managerFallback) return managerFallback;
    }
  }

  if (options.departmentId) {
    const department = await prisma.department.findUnique({
      where: { id: options.departmentId },
      select: { headId: true },
    });
    if (department?.headId) return department.headId;

    const managerFallback = await findManagerByDepartmentFields(options.departmentId, normalizedDepartmentName);
    if (managerFallback) return managerFallback;
  }

  if (normalizedDepartmentName) {
    const department = await findDepartmentByFuzzyName(normalizedDepartmentName);
    if (department?.headId) return department.headId;

    const managerFallback = await findManagerByDepartmentFields(options.departmentId, normalizedDepartmentName);
    if (managerFallback) return managerFallback;
  }

  // Final fallback: try to locate an HR manager by position/role within the department
  const hrManager = await findHrManagerForDepartment({ departmentId: options.departmentId, departmentName: normalizedDepartmentName });
  if (hrManager) return hrManager;

  return null;
}
