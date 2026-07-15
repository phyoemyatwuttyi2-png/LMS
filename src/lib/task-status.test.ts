import { describe, expect, it } from 'vitest';
import { isCompletedTaskStatus, shouldShowOverdueState } from './task-status';

describe('task status helpers', () => {
  it('treats capitalized completed statuses as completed', () => {
    expect(isCompletedTaskStatus('Completed')).toBe(true);
    expect(isCompletedTaskStatus('completed')).toBe(true);
  });

  it('does not mark completed tasks as overdue even when the due date is in the past', () => {
    const pastDueDate = new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString();

    expect(shouldShowOverdueState({ status: 'Completed', dueDate: pastDueDate })).toBe(false);
    expect(shouldShowOverdueState({ status: 'COMPLETED', dueDate: pastDueDate })).toBe(false);
  });

  it('still marks overdue pending tasks', () => {
    const pastDueDate = new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString();

    expect(shouldShowOverdueState({ status: 'IN_PROGRESS', dueDate: pastDueDate })).toBe(true);
  });
});
