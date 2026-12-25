// Presentation checks mirror the Backend contract. The API remains the authority.
export function passwordValid(value: string): boolean {
  return (
    [...value].length >= 12 &&
    [...value].length <= 128 &&
    !/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(value)
  );
}

export function cleanTotpDigits(raw: string): string {
  return raw.replace(/\D+/g, '').slice(0, 6);
}

export function totpValid(value: string): boolean {
  return /^[0-9]{6}$/.test(value);
}

export function recoveryCodeValid(value: string): boolean {
  const stripped = value
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '');
  return /^[0-9A-HJKMNP-TV-Z]{16}$/.test(stripped);
}
