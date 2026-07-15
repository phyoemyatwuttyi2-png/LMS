import { compare } from "bcryptjs";
import { prisma } from "@/lib/prisma";
import type { UserRole } from "@/lib/enums";

export async function validateCredentials(
  identifier: string,
  password: string,
  allowedRoles?: UserRole[]
) {
  const id = identifier.trim();
  const normalizedEmployeeId = id.toUpperCase();
  const normalizedEmail = id.toLowerCase();

  const whereOr: any[] = [
    { employeeId: normalizedEmployeeId },
    { username: id },
    { email: normalizedEmail },
    { phone: id },
  ];

  // If identifier looks like a short name (no @), also allow matching email local-part
  if (!id.includes("@")) {
    whereOr.push({ email: { startsWith: id } });
  }

  const user = await prisma.user.findFirst({
    where: {
      isActive: true,
      ...(allowedRoles?.length ? { role: { in: allowedRoles } } : {}),
      OR: whereOr,
    },
    include: { hrPermissions: true },
  });

  if (!user) return null;
  if (allowedRoles?.length && !allowedRoles.includes(user.role as UserRole)) return null;

  const employeeRecord = await prisma.employeeRecord.findUnique({
    where: { employeeId: user.employeeId },
  });

  if (!employeeRecord || !employeeRecord.isActive) return null;

  const valid = await compare(password, user.passwordHash);
  if (!valid) return null;

  return user;
}
