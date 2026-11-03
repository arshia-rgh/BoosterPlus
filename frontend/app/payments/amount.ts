import { minorDisplay } from "../catalog/price-estimate";
import { maximumMinor } from "../resale/market-price";

// Accepted wallet seller terms may retain their older six-decimal storage.
// Only exact cents are displayed as USD; never round a historical obligation.
export function walletAmount(value: string) {
  const minor = maximumMinor(value.replace(/(\.\d{2})0+$/, "$1"));
  return minor ? minorDisplay(minor) : value;
}
