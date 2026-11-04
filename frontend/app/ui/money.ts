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
