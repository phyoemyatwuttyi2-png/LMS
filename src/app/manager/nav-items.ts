export function getManagerNavItems() {
  return [
    { href: '/manager/dashboard', label: 'Dashboard' },
    { href: '/manager/team', label: 'Team' },
    { href: '/manager/tasks', label: 'Task Assign' },
    { href: '/manager/approvals', label: 'Approvals' },
    { href: '/manager/staff-reports', label: 'Staff Report' },
    { href: '/manager/reports', label: 'Reports' },
    { href: '/manager/requests/leave', label: 'Leave' },
    { href: '/manager/requests/overtime', label: 'Overtime' },
    { href: '/manager/leave-balance', label: 'Leave Balance' },
    { href: '/manager/unrequested-leave', label: 'Emergency Leave' },
  ];
}
