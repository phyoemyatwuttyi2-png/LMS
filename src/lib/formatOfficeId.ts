export function formatOfficeId(role: string | null | undefined, officeId: string | number | null | undefined): string {
  const prefixMap: Record<string, string> = {
    SUPER_ADMIN: 'SA',
    SUPERADMIN: 'SA',
    SA: 'SA',
    HR: 'HR',
    HR_ADMIN: 'HR',
    MANAGER: 'MG',
    MG: 'MG',
    EMPLOYEE: 'EMP',
    EMP: 'EMP',
  };

  const roleKey = String(role ?? '').trim().toUpperCase();
  const prefix = prefixMap[roleKey] ?? (roleKey || 'EMP') ? (prefixMap[roleKey] ?? 'EMP') : 'EMP';

  const num = Number(officeId ?? 0);
  const safeNum = Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0;
  const padded = String(safeNum).padStart(4, '0');

  return `${prefix}-${padded}`;
}

export default formatOfficeId;
