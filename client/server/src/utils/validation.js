export function normalizeIndianPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
}

export function isValidFullName(value) {
  const trimmed = String(value || '').trim();
  return trimmed.length >= 2 && /^[A-Za-z\s]+$/.test(trimmed);
}

export function isValidIndianPhone(value) {
  const digits = normalizeIndianPhone(value);
  return /^[6-9]\d{9}$/.test(digits);
}

export function isValidIndianPincode(value) {
  return /^[1-9]\d{5}$/.test(String(value || '').trim());
}
