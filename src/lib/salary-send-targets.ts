export type SalarySendMode = "SEARCH_EMPLOYEE" | "FILTER_BY_ROLE";

export type SalaryTargetPayload = {
  sendMode?: SalarySendMode | string | null;
  selectedEmployeeId?: string | null;
  selectedRole?: string | null;
  targetUserIds?: Array<string | null | undefined>;
};

type SalaryTargetCandidate = {
  id: string;
  employeeId?: string | null;
  role?: string | null;
};

export function normalizeSalarySendMode(sendMode?: SalarySendMode | string | null): SalarySendMode {
  return sendMode === "FILTER_BY_ROLE" ? "FILTER_BY_ROLE" : "SEARCH_EMPLOYEE";
}

export function resolveSalaryTargetUsers<T extends SalaryTargetCandidate>(
  users: T[],
  payload: SalaryTargetPayload,
): T[] {
  const explicitTargetUserIds = (payload.targetUserIds ?? [])
    .filter((value): value is string => Boolean(value && String(value).trim()))
    .map((value) => String(value).trim());

  if (explicitTargetUserIds.length > 0) {
    return users.filter((user) => explicitTargetUserIds.includes(user.id) || explicitTargetUserIds.includes(user.employeeId ?? ""));
  }

  const mode = normalizeSalarySendMode(payload.sendMode);

  if (mode === "SEARCH_EMPLOYEE") {
    const selectedEmployeeId = payload.selectedEmployeeId?.trim();
    if (!selectedEmployeeId) return [];
    return users.filter((user) => user.id === selectedEmployeeId || user.employeeId === selectedEmployeeId);
  }

  const selectedRole = payload.selectedRole?.trim();
  if (!selectedRole || selectedRole === "ALL") return [];
  return users.filter((user) => user.role === selectedRole);
}
