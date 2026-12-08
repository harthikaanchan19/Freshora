export function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function validateFullName(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'Full name is required.';
  if (trimmed.length < 2) return 'Full name must be at least 2 characters.';
  if (!/^[A-Za-z\s]+$/.test(trimmed)) return 'Full name must contain letters and spaces only.';
  return '';
}

export function validateEmail(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'Email address is required.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) return 'Enter a valid email address.';
  return '';
}

export function validateIndianPhone(value, { required = true } = {}) {
  const raw = String(value || '').trim();
  if (!raw) return required ? 'Phone number is required.' : '';
  const digits = normalizeIndianPhone(raw);
  if (!/^[6-9]\d{9}$/.test(digits)) {
    return 'Enter a valid 10-digit Indian mobile number (starting with 6–9).';
  }
  return '';
}

export function validatePassword(value) {
  const v = String(value || '');
  if (!v) return 'Password is required.';
  if (v.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Z]/.test(v)) return 'Include at least one uppercase letter.';
  if (!/[a-z]/.test(v)) return 'Include at least one lowercase letter.';
  if (!/[0-9]/.test(v)) return 'Include at least one number.';
  if (!/[^A-Za-z0-9]/.test(v)) return 'Include at least one special character.';
  return '';
}

export function validateConfirmPassword(password, confirmPassword) {
  const v = String(confirmPassword || '');
  if (!v) return 'Please confirm your password.';
  if (v !== String(password || '')) return 'Passwords do not match.';
  return '';
}

export function validateAddressLine(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'Address is required.';
  if (trimmed.length < 5) return 'Enter a complete house, flat, or street address.';
  return '';
}

export function validateCityOrState(value, label = 'Field') {
  const trimmed = String(value || '').trim();
  if (!trimmed) return `${label} is required.`;
  if (!/^[A-Za-z\s.-]+$/.test(trimmed)) return `${label} must contain letters only.`;
  return '';
}

export function validateIndianPincode(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return 'PIN code is required.';
  if (!/^[1-9]\d{5}$/.test(trimmed)) return 'Enter a valid 6-digit Indian PIN code.';
  return '';
}
