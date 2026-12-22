/**
 * Finance views are sub-routes, `/admin/finance/<view>` (03 §2.5, §3.1;
 * DESIGN §7.3), so each one can be deep-linked. Wallet settings is
 * owner-only: it is hidden for other roles, never shown disabled.
 */
import type { Translator } from "../i18n/runtime";

// In the canvas's order (AdmFinPayments board).
export const financeViews = [
  { key: "payments", label: "Order payments" },
  { key: "withdrawals", label: "Withdrawals" },
  { key: "deposits", label: "Deposits" },
  { key: "wallet-activity", label: "Wallet activity" },
  { key: "cases", label: "Refunds" },
  { key: "payouts", label: "Seller earnings" },
  { key: "booster-earnings", label: "Booster earnings" },
  { key: "wallet-settings", label: "Wallet settings", owner: true },
  { key: "policy", label: "Payment policy" },
  { key: "reconcile", label: "Reconciliation" },
] as const;
export type FinanceView = (typeof financeViews)[number]["key"];
/** Shown at `/admin/finance` itself. */
export const defaultFinanceView: FinanceView = "payments";

export function isFinanceView(value: unknown): value is FinanceView {
  return financeViews.some((view) => view.key === value);
}
export function financeViewLabel(
  key: string,
  t?: Translator,
): string | undefined {
  const label = financeViews.find((view) => view.key === key)?.label;
  return label && t
    ? t(`metadata:finance.views.${key}`, { defaultValue: label })
    : label;
}
/**
 * The page name of a finance view (one name per module, DESIGN §13.3): the
 * h1 is the view ("Withdrawals"); Refunds has its own sidebar entry.
 */
export function financeTitle(view: string | undefined, t?: Translator) {
  return (
    (view ? financeViewLabel(view, t) : undefined) ??
    t?.("metadata:finance.title", { defaultValue: "Finance" }) ??
    "Finance"
  );
}
/** The document title adds the module: "Withdrawals · Finance". */
export function financeDocumentTitle(view: string | undefined, t?: Translator) {
  const title = financeTitle(view, t);
  return !view || !isFinanceView(view) || view === "cases"
    ? title
    : (t?.("metadata:finance.sectionTitle", {
        section: title,
        defaultValue: "{{section}} · Finance",
      }) ?? `${title} · Finance`);
}
/** The canonical path of a view; the default view lives at the root. */
export function financeViewPath(view: FinanceView): string {
  return `/admin/finance/${view}`;
}
/** A link between Finance views keeps the payout page: losing it discards payout drafts. */
export function financeViewLink(
  view: FinanceView,
  params: URLSearchParams,
  query: Record<string, string> = {},
): string {
  const kept = params.get("payoutAfter");
  const search = new URLSearchParams({
    ...(kept !== null && { payoutAfter: kept }),
    ...query,
  }).toString();
  return financeViewPath(view) + (search && `?${search}`);
}

/**
 * Splits `…/finance` or `…/finance/<segment>` (with or without the /admin
 * prefix of the admin host); anything deeper is another route.
 */
function financePath(pathname: string) {
  const parts = pathname.split("/");
  while (parts.length > 1 && parts.at(-1) === "") parts.pop();
  const index = parts.lastIndexOf("finance");
  if (index < 1 || parts.length > index + 2) return null;
  return {
    base: parts.slice(0, index + 1).join("/"),
    segment: parts.at(index + 1),
  };
}
/** Finance and its view sub-routes are one record for the leave guard. */
export function isFinancePath(pathname: string) {
  const match = financePath(pathname);
  return (
    !!match &&
    (match.base === "/finance" || match.base === "/admin/finance") &&
    (match.segment === undefined || /^[a-z-]+$/.test(match.segment))
  );
}

/**
 * Older links used `/admin/finance?view=x`. Returns the path form, keeping
 * every other query parameter, or null when the URL needs no change. An
 * unknown `view` is dropped. A `view` query next to a path view (left by a
 * filter that still writes it) is removed; the path wins. An unknown path
 * view goes to Finance itself rather than showing a view under a wrong
 * address.
 */
export function financeRedirect(pathname: string, search: string) {
  // A client navigation reaches the loader through React Router's single
  // fetch (`/admin/finance/cases.data?_routes=…`): the same page, whose
  // own path and parameter never decide or reach the address (round 14, S1).
  const match = financePath(pathname.replace(/\.data$/, ""));
  if (!match) return null;
  const { base, segment } = match;
  const query = new URLSearchParams(search);
  query.delete("_routes");
  const known = segment === undefined || isFinanceView(segment);
  if (!query.has("view") && known) return null;
  const requested = query.get("view");
  query.delete("view");
  const view = known
    ? (segment ?? (isFinanceView(requested) ? requested : undefined))
    : undefined;
  const path = view ? `${base}/${view}` : base;
  return path + (query.size ? `?${query.toString()}` : "");
}
