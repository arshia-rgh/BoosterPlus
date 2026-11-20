import { createFormatters } from "../i18n/format";
import type { Locale } from "../i18n/locale";
import { maximumMinor } from "../resale/market-price";

// Accepted wallet seller terms may retain their older six-decimal storage.
// Only exact cents are displayed as USD; never round a historical obligation.
export function walletAmount(value: string, locale: Locale = "en") {
  const minor = maximumMinor(value.replace(/(\.\d{2})0+$/, "$1"));
  return minor ? createFormatters(locale).formatMinor(minor) : value;
}
