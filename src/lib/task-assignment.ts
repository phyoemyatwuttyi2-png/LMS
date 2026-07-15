export type ManagerAssignmentContext = {
  id?: string;
  departmentId?: string | null;
  departmentName?: string | null;
  headedDepartment?: {
    id?: string | null;
    name?: string | null;
  } | null;
};

export function buildAssignableStaffFilter(manager?: ManagerAssignmentContext | null) {
  const departmentId = manager?.headedDepartment?.id ?? manager?.departmentId;
  const departmentName = manager?.headedDepartment?.name ?? manager?.departmentName;

  if (departmentId) {
    return { departmentId, isActive: true };
  }

  if (departmentName) {
    return { departmentName, isActive: true };
  }

  return null;
}

export function filterAssignableStaffIds(allowedIds: string[], selectedIds: string[]) {
  const allowed = new Set(allowedIds);
  return selectedIds.filter((id) => allowed.has(id));
}
