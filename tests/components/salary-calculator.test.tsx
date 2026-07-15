// @vitest-environment jsdom
import React from 'react';
// @ts-ignore
globalThis.React = React;
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import SalaryCalculator from '../../src/components/hr-admin/salary-calculator';

describe('SalaryCalculator', () => {
  it('updates leave fund from a manually entered leave-day value', async () => {
    render(
      <SalaryCalculator
        employees={[
          {
            id: 'emp1',
            name: 'Jane Doe',
            role: 'EMPLOYEE',
            basicSalary: 300000,
            hasRecentLeave: false,
            recentLeaveDays: 0,
            leaveDaysUsedThisMonth: 0,
            monthlyAnnualEntitlement: 10,
            monthlyCasualEntitlement: 0,
            remainingAnnualLeave: 20,
            remainingCasualLeave: 0,
          },
        ]}
      />
    );

    const leaveDaysInput = screen.getByLabelText('Leave Days');
    await userEvent.clear(leaveDaysInput);
    await userEvent.type(leaveDaysInput, '12');

    expect(screen.getByText('20,000')).toBeInTheDocument();
  });
});
