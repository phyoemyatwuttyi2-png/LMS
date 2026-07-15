import { describe, expect, it } from 'vitest';
import { getManagerNavItems } from '@/app/manager/nav-items';

describe('getManagerNavItems', () => {
  it('exposes Leave and Overtime as independent top-level menu items and removes the Requests group', () => {
    const navItems = getManagerNavItems();

    expect(navItems).toEqual([
      { href: '/manager/dashboard', label: 'Dashboard' },
      { href: '/manager/team', label: 'Team' },
      { href: '/manager/tasks', label: 'Task Assign' },
      { href: '/manager/approvals', label: 'Approvals' },
      { href: '/manager/staff-reports', label: 'Staff Report' },
      { href: '/manager/reports', label: 'Reports' },
      { href: '/manager/requests/leave', label: 'Leave' },
      { href: '/manager/requests/overtime', label: 'Overtime' },
      { href: '/manager/leave-balance', label: 'Leave Balance' },
      { href: '/manager/unrequested-leave', label: 'Unrequested Leave' },
    ]);
  });
});
