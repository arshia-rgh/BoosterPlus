/** Exact minor-unit formatting; never floating point. */
export function minorAmount(value: string): string {
  const amount = BigInt(value),
    negative = amount < 0n,
    absolute = negative ? -amount : amount;
  return `${negative ? "−" : ""}${String(absolute / 100n)}.${String(absolute % 100n).padStart(2, "0")}`;
}
export function money(currency: string, value: string): string {
  // Negative amounts read "−USD 11.25", matching every breakdown.
  return value.startsWith("-")
    ? `−${currency} ${minorAmount(value.slice(1))}`
    : `${currency} ${minorAmount(value)}`;
}

/**
 * AA1/AB2 (D1): true for a numeric amount ("12.99", "1,250"). A value an API
 * sends in a money slot that is not a number ("Ready") stays plain text.
 */
export function isAmount(value: string): boolean {
  return /^\d[\d.,]*$/.test(value.trim());
}
