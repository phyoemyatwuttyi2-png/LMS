export type ValidatorName = 'required' | 'email' | 'myanmarPhone' | 'number' | 'date' | 'password';

export function validateValue(value: any, validators: ValidatorName[] = []): string | null {
  const v = typeof value === 'string' ? value.trim() : value;
  for (const validator of validators) {
    if (validator === 'required') {
      if (v === '' || v === null || v === undefined) return 'This field is required.';
    }

    if (validator === 'email') {
      const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (v && !re.test(String(v))) return 'Enter a valid email address.';
    }

    if (validator === 'myanmarPhone') {
      // Myanmar mobile numbers should start with +959 followed by 9 digits (e.g. +959XXXXXXXXX)
      const re = /^\+959\d{9}$/;
      if (v && !re.test(String(v))) return 'Enter a Myanmar phone number starting with +959 followed by 9 digits.';
    }

    if (validator === 'number') {
      if (v !== '' && v !== null && isNaN(Number(v))) return 'Enter a valid number.';
    }

    if (validator === 'date') {
      if (v) {
        const d = new Date(String(v));
        if (Number.isNaN(d.getTime())) return 'Enter a valid date.';
      }
    }

    if (validator === 'password') {
      // Password rules: min 8 characters, at least one uppercase, one lowercase and one digit
      const s = String(v || '');
      if (s.length < 8) return 'Password must be at least 8 characters.';
      if (!/[A-Z]/.test(s)) return 'Password must include at least one uppercase letter.';
      if (!/[a-z]/.test(s)) return 'Password must include at least one lowercase letter.';
      if (!/[0-9]/.test(s)) return 'Password must include at least one digit.';
    }
  }
  return null;
}

export function validateMap(map: Record<string, { value: any; validators: ValidatorName[] }>) {
  const errors: Record<string, string> = {};
  for (const k of Object.keys(map)) {
    const entry = map[k];
    const err = validateValue(entry.value, entry.validators || []);
    if (err) errors[k] = err;
  }
  return errors;
}
