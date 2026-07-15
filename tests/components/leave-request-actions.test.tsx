// @vitest-environment jsdom
import React from 'react';
// Ensure React is available as a global for JSX runtime in tests
// (some transforms expect a `React` variable when compiling JSX)
// @ts-ignore
globalThis.React = React;
import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor, within, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, describe, it, beforeEach, expect } from 'vitest';

import { LeaveRequestActions } from '../../src/components/role-pages/leave-request-actions';
// Mock UI Button used by the component (avoid alias resolution issues)
vi.mock('../../src/components/ui/button', () => ({
  Button: (props: any) => <button {...props}>{props.children}</button>,
  buttonVariants: () => '',
}));

// Also mock the alias the component files use
vi.mock('@/components/ui/button', () => ({
  Button: (props: any) => <button {...props}>{props.children}</button>,
  buttonVariants: () => '',
}));

beforeEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

const sampleRequest = {
  id: 'lr1',
  leaveType: 'CASUAL',
  startDate: '2026-06-20',
  endDate: '2026-06-21',
  totalDays: 2,
  reason: 'Personal',
  status: 'PENDING',
  user: { name: 'John Doe', email: 'john@example.com' },
};

describe('LeaveRequestActions UI', () => {
  it('approves a pending request', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, status: 'APPROVED' }) });
    // @ts-ignore
    global.fetch = fetchMock;

    render(<LeaveRequestActions initialRequests={[sampleRequest]} />);

    // find the row for John Doe
    const row = screen.getByText('John Doe').closest('tr')!;
    const { getByRole } = within(row);

    const approveButton = getByRole('button', { name: /Approve/i });
    await userEvent.click(approveButton);

    // confirm button appears
    const confirm = await screen.findByText('Confirm Approve');
    await userEvent.click(confirm);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await screen.findByText('APPROVED');
  });

  it('rejects a pending request with reason', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, status: 'REJECTED' }) });
    // @ts-ignore
    global.fetch = fetchMock;

    render(<LeaveRequestActions initialRequests={[sampleRequest]} />);

    const row = screen.getByText('John Doe').closest('tr')!;
    const { getByRole } = within(row);

    const rejectButton = getByRole('button', { name: /Reject/i });
    await userEvent.click(rejectButton);

    // select reason
    const reasonSelect = await screen.findByRole('combobox');
    await userEvent.selectOptions(reasonSelect as HTMLSelectElement, 'Department workload issue');

    const confirm = await screen.findByText('Confirm Reject');
    await userEvent.click(confirm);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    await screen.findByText('REJECTED');
  });

  it('shows unrequested leave as notification-only without approval actions', () => {
    render(
      <LeaveRequestActions
        initialRequests={[
          {
            ...sampleRequest,
            managerNotes: 'unrequested:true;managerId:123;createdByManager:true',
          },
        ]}
      />
    );

    expect(screen.getByText('Notification only')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Approve/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reject/i })).not.toBeInTheDocument();
  });
});
