import type { PriceReview } from "./model";

// Automatic supplier price check formatting. Amounts are never rounded: supplier
// totals keep every supplied decimal and our prices are exact cents.
function exactDecimal(value: string): boolean {
  const [whole = "", fraction, extra] = value.split(".");
  return (
    extra === undefined &&
    /^[0-9]{1,12}$/.test(whole) &&
    (whole === "0" || !whole.startsWith("0")) &&
    (fraction === undefined || /^[0-9]{1,18}$/.test(fraction))
  );
}

export function usdCents(minor: string): string {
  if (!/^[0-9]{1,12}$/.test(minor)) return "Not available";
  const n = BigInt(minor);
  return `USD ${String(n / 100n)}.${String(n % 100n).padStart(2, "0")}`;
}

export function usdDecimal(value: string): string {
  if (!exactDecimal(value)) return "Not available";
  const [whole, fraction = ""] = value.split(".");
  return `USD ${whole ?? "0"}.${fraction.padEnd(2, "0")}`;
}

// Exact comparison: our cents against the supplier's exact decimal total.
export function belowCost(sellingMinor: string, supplierTotal: string) {
  if (!/^[0-9]{1,12}$/.test(sellingMinor) || !exactDecimal(supplierTotal))
    return false;
  const [whole = "0", fraction = ""] = supplierTotal.split(".");
  const digits = Math.max(fraction.length, 2);
  const supplier =
    BigInt(whole) * 10n ** BigInt(digits) +
    BigInt(fraction.padEnd(digits, "0"));
  const ours = BigInt(sellingMinor) * 10n ** BigInt(digits - 2);
  return ours < supplier;
}

export function intervalLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60),
    rest = minutes % 60;
  const hourText = hours === 1 ? "1 hour" : `${String(hours)} hours`;
  const minuteText = rest === 1 ? "1 minute" : `${String(rest)} minutes`;
  if (hours === 0) return minuteText;
  if (rest === 0) return hourText;
  // "90 minutes" reads more naturally than "1 hour 30 minutes".
  if (minutes < 120) return `${String(minutes)} minutes`;
  return `${hourText} ${minuteText}`;
}

export function shortTime(iso: string, now = new Date()): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return "";
  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  };
  if (value.getFullYear() !== now.getFullYear()) options.year = "numeric";
  return new Intl.DateTimeFormat("en-GB", options).format(value);
}

export function shortDate(iso: string, now = new Date()): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return "";
  const options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
  };
  if (value.getFullYear() !== now.getFullYear()) options.year = "numeric";
  return new Intl.DateTimeFormat("en-GB", options).format(value);
}

export function clockTime(iso: string): string {
  const value = new Date(iso);
  if (Number.isNaN(value.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(value);
}

type Tone = "warning" | "danger" | "neutral";
export function priceBadge(
  status: PriceReview["status"],
): { label: string; tone: Tone } | null {
  switch (status) {
    case "override_changed":
      return { label: "Supplier price changed", tone: "warning" };
    case "requirements_changed":
      return { label: "Requirements changed", tone: "danger" };
    case "needs_refresh":
      return { label: "Needs refresh", tone: "warning" };
    case "unreleased":
      return { label: "Availability check pending", tone: "neutral" };
    case "unavailable":
      return { label: "Supplier offer unavailable", tone: "warning" };
    case "check_failed":
      return { label: "Couldn’t check the supplier", tone: "neutral" };
    default:
      return null;
  }
}

export function alertBody(review: PriceReview): string {
  const auto = review.automation;
  if (auto) {
    if (review.state === "archived")
      return "Archived. Automatic supplier updates are stopped.";
    if (auto.hold === "requirements_changed")
      return "A delivery requirement or purchase condition could not be updated automatically. Review this exception; other eligible linked sources can remain available.";
    if (auto.hold === "needs_refresh")
      return review.state === "draft"
        ? "Automatic publication needs attention. " +
            publicationIssue(auto.issue)
        : "New purchases are blocked until you review and publish the refreshed draft.";
    if (review.state === "paused")
      return "Paused by staff. Supplier checks will not resume sales.";
    if (auto.issue === "check_failed")
      return "Couldn’t check the supplier. The last confirmed price is kept; another check is scheduled.";
    if (auto.hold === "unavailable" && review.state === "draft")
      return auto.recoveries
        ? "Availability returned. Waiting for a second successful check before publication."
        : "Currently unavailable. This approved draft stays private until availability and product checks pass.";
    if (auto.hold === "unavailable")
      return auto.recoveries
        ? "Availability returned. Waiting for a second successful check before new purchases resume."
        : "Temporarily held. New purchases resume automatically after availability is confirmed.";
    if (auto.publish_when_ready)
      return "Approved for automatic publication after checks pass.";
    if (auto.hold === "unreleased" || auto.hold === "availability_pending")
      return "Availability check pending. Purchases stay on hold until the current product checks pass.";
  }
  switch (review.status) {
    case "override_changed":
      return "Your fixed price was not changed.";
    case "requirements_changed":
      return "A supplier requirement needs review. Routine supported field changes update automatically; this exception is excluded until resolved. Other eligible linked sources can remain available.";
    case "needs_refresh":
      return "The new supplier price couldn't be applied because this product no longer meets current publication rules. Refresh it from the supplier catalog and publish it again.";
    case "unreleased":
      return "Availability check pending. The next supplier check will verify this product.";
    case "unavailable":
      return `The supplier didn't list this offer in the last ${String(review.failures)} checks. Your price was not changed.`;
    case "check_failed":
      return `The last ${String(review.failures)} checks couldn't read this offer. Your price was not changed.`;
    default:
      return "";
  }
}

const severity: PriceReview["status"][] = [
  "requirements_changed",
  "needs_refresh",
  "override_changed",
  "unavailable",
  "check_failed",
];
export function bySeverity(items: PriceReview[]): PriceReview[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        severity.indexOf(a.item.status) - severity.indexOf(b.item.status) ||
        a.index - b.index,
    )
    .map(({ item }) => item);
}

export function showAmounts(review: PriceReview): boolean {
  return (
    review.status === "override_changed" ||
    (review.status === "needs_refresh" &&
      !!review.baseline_total &&
      !!review.supplier_total &&
      review.baseline_total !== review.supplier_total)
  );
}

export function costLabel(quantity: string): string {
  return quantity === "1" || quantity === ""
    ? "Supplier cost"
    : `Supplier cost for ${quantity} units`;
}

export function supplierLink(review: PriceReview): string {
  return review.supplier_product_id
    ? `/admin/shop/suppliers?${new URLSearchParams({ q: review.supplier_product_id }).toString()}`
    : "/admin/shop/suppliers";
}

function publicationIssue(issue: string): string {
  if (issue === "draft_changed")
    return "This draft changed after approval. Review the saved draft again.";
  if (issue === "draft_review_required")
    return "Review and approve this saved draft before it can publish.";
  return "Current artwork, game, delivery or publication rules need review. Open the product to resolve them.";
}
export function automaticAction(action: string): string {
  switch (action) {
    case "published_automatically":
      return "Published automatically after checks passed";
    case "purchases_held":
      return "New purchases held";
    case "purchases_resumed":
      return "Automatic supplier hold cleared";
    default:
      return "Price updated automatically";
  }
}
