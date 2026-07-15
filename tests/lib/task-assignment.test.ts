import { describe, expect, it } from 'vitest';
import { buildAssignableStaffFilter, filterAssignableStaffIds } from '@/lib/task-assignment';

describe('task assignment scoping', () => {
  it('returns a department filter for a manager with a headed department', () => {
    const filter = buildAssignableStaffFilter({
      departmentId: null,
      departmentName: null,
      headedDepartment: { id: 'dept-1', name: 'Engineering' },
    });

    expect(filter).toEqual({ departmentId: 'dept-1', isActive: true });
  });

  it('keeps only assignee ids that belong to the manager department', () => {
    const allowedIds = filterAssignableStaffIds(['user-1', 'user-2', 'user-3'], ['user-1', 'user-3']);

    expect(allowedIds).toEqual(['user-1', 'user-3']);
  });
});
