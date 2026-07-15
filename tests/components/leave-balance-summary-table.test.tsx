// @vitest-environment jsdom
import React from 'react';
// Ensure React is available for JSX runtime in tests
// @ts-ignore
globalThis.React = React;
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { LeaveBalanceSummaryTable } from '../../src/components/staff/leave-balance-summary-table';

describe('LeaveBalanceSummaryTable', () => {
  it('renders approved leave totals from requests and keeps remaining balance consistent', () => {
    const leaveBalances = [
      {
        id: 'b1',
        leaveType: 'ANNUAL',
        allocatedDays: 10,
        usedDays: 0,
        remainingDays: 10,
        carriedForward: 0,
      },
      {
        id: 'b2',
        leaveType: 'UNPAID_MEDICAL',
        allocatedDays: 30,
        usedDays: 0,
        remainingDays: 30,
        carriedForward: 0,
      },
    ];

    const requests = [
      { id: 'r1', leaveType: 'ANNUAL', totalDays: 2, status: 'APPROVED' },
      { id: 'r2', leaveType: 'ANNUAL', totalDays: 2, status: 'APPROVED' },
      { id: 'r3', leaveType: 'UNPAID', totalDays: 3, status: 'APPROVED' },
      { id: 'r4', leaveType: 'ANNUAL', totalDays: 1, status: 'PENDING' },
    ];

    render(<LeaveBalanceSummaryTable leaveBalances={leaveBalances} requests={requests} />);

    expect(screen.getByText('Annual Leave')).toBeTruthy();
    expect(screen.getByText('4 days')).toBeTruthy();
    expect(screen.getByText('6 days')).toBeTruthy();

    expect(screen.getByText('Unpaid Leave')).toBeTruthy();
    expect(screen.getByText('3 days')).toBeTruthy();
    expect(screen.getByText('27 days')).toBeTruthy();
  });

  it('normalizes UNPAID requests to UNPAID_MEDICAL for leave balance calculations', () => {
    const leaveBalances = [
      {
        id: 'b3',
        leaveType: 'UNPAID_MEDICAL',
        allocatedDays: 20,
        usedDays: 0,
        remainingDays: 20,
        carriedForward: 0,
      },
    ];

    const requests = [
      { id: 'r5', leaveType: 'UNPAID', totalDays: 5, status: 'APPROVED' },
    ];

    render(<LeaveBalanceSummaryTable leaveBalances={leaveBalances} requests={requests} />);

    expect(screen.getAllByText('Unpaid Leave').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('5 days')).toBeTruthy();
    expect(screen.getByText('25 days')).toBeTruthy();
  });

  it('falls back to persisted usedDays when there are no approved requests', () => {
    const leaveBalances = [
      {
        id: 'b3',
        leaveType: 'CASUAL',
        allocatedDays: 8,
        usedDays: 2,
        remainingDays: 6,
        carriedForward: 0,
      },
    ];

    const requests: any[] = [];

    render(<LeaveBalanceSummaryTable leaveBalances={leaveBalances} requests={requests} />);

    expect(screen.getByText('Casual Leave')).toBeTruthy();
    expect(screen.getByText('2 days')).toBeTruthy();
    expect(screen.getAllByText('6 days').length).toBeGreaterThanOrEqual(1);
  });

  it('overrides stale persisted usedDays with actual approved amounts', () => {
    const leaveBalances = [
      {
        id: 'b4',
        leaveType: 'ANNUAL',
        allocatedDays: 10,
        usedDays: 8,
        remainingDays: 2,
        carriedForward: 0,
      },
    ];

    const requests = [
      { id: 'r6', leaveType: 'ANNUAL', totalDays: 3, status: 'APPROVED' },
    ];

    render(<LeaveBalanceSummaryTable leaveBalances={leaveBalances} requests={requests} />);

    expect(screen.getAllByText('Annual Leave').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('3 days').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('7 days')).toBeTruthy();
  });

  it('filters approved leave totals by selected start/end date', async () => {
    const leaveBalances = [
      {
        id: 'b5',
        leaveType: 'ANNUAL',
        allocatedDays: 12,
        usedDays: 0,
        remainingDays: 12,
        carriedForward: 0,
      },
    ];

    const requests = [
      { id: 'r7', leaveType: 'ANNUAL', totalDays: 2, status: 'APPROVED', startDate: '2026-05-01', endDate: '2026-05-02' },
      { id: 'r8', leaveType: 'ANNUAL', totalDays: 3, status: 'APPROVED', startDate: '2026-06-10', endDate: '2026-06-12' },
    ];

    const { container } = render(<LeaveBalanceSummaryTable leaveBalances={leaveBalances} requests={requests} />);
    const view = within(container);

    const startInput = view.getAllByLabelText('Start date')[0] as HTMLInputElement;
    const endInput = view.getAllByLabelText('End date')[0] as HTMLInputElement;

    fireEvent.change(startInput, { target: { value: '2026-06-01' } });
    fireEvent.change(endInput, { target: { value: '2026-06-30' } });

    console.log('CONTAINER_TEXT', container.textContent);

    expect(await view.findByText('3 days')).toBeTruthy();
    expect(await view.findByText('9 days')).toBeTruthy();
  });
});
