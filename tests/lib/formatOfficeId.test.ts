import { describe, it, expect } from 'vitest';
import { formatOfficeId } from '@/lib/formatOfficeId';

describe('formatOfficeId', () => {
  it('formats Super Admin', () => {
    expect(formatOfficeId('SUPER_ADMIN', 1)).toBe('SA-0001');
    expect(formatOfficeId('SA', 1)).toBe('SA-0001');
  });

  it('formats HR', () => {
    expect(formatOfficeId('HR', 10)).toBe('HR-0010');
    expect(formatOfficeId('HR_ADMIN', '10')).toBe('HR-0010');
  });

  it('formats Manager', () => {
    expect(formatOfficeId('MANAGER', 125)).toBe('MG-0125');
    expect(formatOfficeId('MG', '125')).toBe('MG-0125');
  });

  it('formats Employee', () => {
    expect(formatOfficeId('EMPLOYEE', 2)).toBe('EMP-0002');
    expect(formatOfficeId('EMP', '2')).toBe('EMP-0002');
  });

  it('handles unknown roles and invalid numbers', () => {
    expect(formatOfficeId('UNKNOWN', 5)).toBe('EMP-0005');
    expect(formatOfficeId(null, null)).toBe('EMP-0000');
    expect(formatOfficeId(undefined, 'abc')).toBe('EMP-0000');
  });
});
