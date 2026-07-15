import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { isHrDepartment } from "@/lib/departmentHelpers";
import { prisma } from "@/lib/prisma";

export function isHrAdmin(session: any) {
  return Boolean(
    session?.user && (session.user.role === "HR_ADMIN" || session.user.role === "SUPER_ADMIN")
  );
}

export function isHrManager(session: any) {
  if (!session?.user) return false;
  const position = typeof session.user.position === "string" ? session.user.position.trim().toLowerCase() : "";
  return position === "hr manager";
}

export function isSpecialHrResourceUser(session: any) {
  if (!session?.user) return false;
  const employeeId = typeof session.user.employeeId === "string" ? session.user.employeeId.trim().toUpperCase() : "";
  const departmentName = typeof session.user.departmentName === "string" ? session.user.departmentName.trim() : "";
  return employeeId.startsWith("MG") && isHrDepartment(departmentName);
}

export function isHrUser(session: any) {
  if (!session?.user) return false;
  return (
    isHrAdmin(session) ||
    isHrManager(session) ||
    isSpecialHrResourceUser(session) ||
    session.user.role === "HR_HOD"
  );
}

export async function isHrHeadOfDepartment(session: any) {
  // Super admins and explicit HR_HOD role should be treated as having HOD privileges
  if (session?.user && (session.user.role === "SUPER_ADMIN" || session.user.role === "HR_HOD")) return true;
  const userId = await resolveSessionUserId(session);
  if (!userId) return false;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { headedDepartment: true, department: true },
  });
  if (!user) return false;

  const currentHeadedDepartment = user.headedDepartment;
  if (currentHeadedDepartment?.name && isHrDepartment(currentHeadedDepartment.name)) {
    return true;
  }

  const directDepartment = user.department;
  if (directDepartment?.headId === user.id && directDepartment.name && isHrDepartment(directDepartment.name)) {
    return true;
  }

  // Fallback for seeded local HR HOD accounts when department head assignment is not present
  const employeeId = typeof user.employeeId === "string" ? user.employeeId.trim().toUpperCase() : "";
  const isSeededHod = employeeId === "HR-0001" || employeeId === "HR-0004";
  if (isSeededHod && user.role === "HR_HOD") {
    return true;
  }

  return false;
}

export async function resolveSessionUserId(session: any) {
  if (!session?.user) return null;
  if (session.user.id) return session.user.id;

  let currentUser = null;
  if (session.user.email) {
    currentUser = await prisma.user.findUnique({ where: { email: session.user.email } });
  }

  if (!currentUser && session.user.employeeId) {
    currentUser = await prisma.user.findUnique({ where: { employeeId: session.user.employeeId } });
  }

  return currentUser?.id ?? null;
}

export async function requireSuperAdmin() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    throw new Error("Unauthorized");
  }
  return session;
}

export async function requireHrAdmin() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!isHrUser(session)) {
    throw new Error("Unauthorized");
  }
  return session;
}

export async function requireManager() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user || session.user.role !== "MANAGER") {
    throw new Error("Unauthorized");
  }
  return session;
}
