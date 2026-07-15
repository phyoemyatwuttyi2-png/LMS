export type AuthRedirectSession = {
  user?: {
    role?: string;
    position?: string;
  } | null;
} | null;

export function getDashboardRedirectPath(session: AuthRedirectSession): string | undefined {
  const user = session?.user;
  if (!user) {
    return undefined;
  }

  const role = typeof user.role === "string" ? user.role : "";
  const position = typeof user.position === "string" ? user.position.trim().toLowerCase() : "";

  if (role === "SUPER_ADMIN") {
    return "/super-admin/dashboard";
  }

  if (role === "SUPER_ADMIN") {
    return "/super-admin/dashboard";
  }

  if (role === "HR_ADMIN" || position === "hr manager") {
    return "/hr-admin/dashboard";
  }

  if (role === "HR_HOD" || position === "hr hod" || position === "hr head") {
    return "/hr-admin/hod-dashboard";
  }

  if (role === "MANAGER") {
    return "/manager/dashboard";
  }

  if (role === "EMPLOYEE") {
    return "/staff/dashboard";
  }

  return undefined;
}
