import type { Translator } from "../i18n/runtime";
import { pillText } from "../ui/list-rows";
const topupStates = new Map([
  ["new", "Preparing your invoice"],
  ["creating", "Preparing your invoice"],
  ["awaiting_payment", "Awaiting payment"],
  ["confirming", "Verifying payment"],
  ["settled", "Credited to wallet"],
  ["review", "Under review"],
  ["terms_review", "Invoice terms under review"],
  ["uncertain", "Checking invoice with NOWPayments"],
  ["failed", "Failed"],
  ["expired", "Expired"],
  ["credited", "Credited to wallet"],
  ["taken_back", "Refunded"],
]);
const withdrawalStates = new Map([
  ["pending", "Held for review"],
  ["processing", "With our team"],
  ["completed", "Withdrawal completed"],
  ["failed", "Failed\u00a0· funds returned"],
  ["requested", "Requested"],
  ["claimed", "With our team"],
  ["sent", "Sent"],
]);
const depositStates = new Map([
  ["new", "Preparing invoice"],
  ["creating", "Preparing invoice"],
  ["awaiting_payment", "Awaiting payment"],
  ["confirming", "Verifying payment"],
  ["settled", "Credited"],
  ["review", "Finance review"],
  ["taken_back", "Taken back"],
  ["uncertain", "Needs investigation"],
  ["terms_review", "Terms review"],
  ["failed", "Failed"],
  ["expired", "Expired"],
]);
const activityKinds = new Map([
  ["purchase", "Purchase"],
  ["refund", "Refund"],
  ["topup", "Wallet top-up"],
  ["topup_takeback", "Refunded top-up taken back"],
  ["seller_proceeds", "Account sale proceeds"],
  ["booster_earnings", "Boost earnings"],
  ["grant", "Spending credit"],
  ["withdrawal_hold", "Withdrawal requested"],
  ["withdrawal_capture", "Withdrawal sent"],
  ["withdrawal_completed", "Withdrawal sent"],
  ["withdrawal_release", "Withdrawal hold released"],
  // Entries carried over from the pre-wallet transfers (backend
  // wallet_activity.go reads both kinds).
  ["legacy_refund", "Refund"],
  ["legacy_seller_payout", "Account sale proceeds"],
]);
const descriptions = new Map([
  ["recorded", "Recorded wallet movement."],
  [
    "historicalRefund",
    "Staff-approved historical refund credited in the USD amount you accepted.",
  ],
  [
    "refund",
    "Approved order refund restored to its original cash and spending-credit sources.",
  ],
  [
    "purchase",
    "Order paid from the reviewed cash and spending-credit amounts.",
  ],
  ["seller", "Staff-approved payment of your accepted seller obligation."],
  ["booster", "Agreed earnings released after a separate staff decision."],
  ["topup", "Verified funding credited to available cash."],
  ["takeBack", "Refunded top-up taken back from available cash."],
  ["held", "Cash reserved for your withdrawal; it cannot be spent while held."],
  ["released", "Withdrawal failed; the held cash is available again."],
  [
    "completed",
    "Staff recorded the completed transfer and consumed the existing hold.",
  ],
  ["restricted", "Restricted spending credit; it cannot be withdrawn."],
]);
const sourceTitles = new Map([
  ["topup", "Confirmed wallet top-up"],
  ["withdrawal", "Wallet withdrawal"],
  ["unknown", "Historical wallet activity"],
]);
function label(
  values: Map<string, string>,
  group: string,
  key: string,
  t?: Translator,
) {
  const value = values.get(key);
  // AA3: an unmapped state reads in sentence case; saved values are unchanged.
  if (!value) return pillText(key);
  return t ? t(`wallet:${group}.${key}`, { defaultValue: value }) : value;
}
/** English data for callers without a translator (and its tests). */
export const topupStatus = Object.fromEntries(topupStates);
export const withdrawalStatus = Object.fromEntries(withdrawalStates);
export const topupLabel = (state: string, t?: Translator) =>
  label(topupStates, "topupStates", state, t);
export const withdrawalLabel = (state: string, t?: Translator) =>
  label(withdrawalStates, "withdrawalStates", state, t);
export const depositLabel = (state: string, t?: Translator) =>
  label(depositStates, "depositStates", state, t);
/** The entry kind in plain words, or nothing for a kind outside the map:
    never the page title "Wallet activity" (round 33). */
export const activityKindLabel = (kind: string, t?: Translator) =>
  activityKinds.has(kind)
    ? label(activityKinds, "activityKinds", kind, t)
    : undefined;
/** Only repository-owned descriptions are translated; authored grant messages remain intact. */
export function walletDescription(value: string, t?: Translator) {
  const match = [...descriptions].find(([, text]) => text === value);
  return match && t
    ? t(`wallet:descriptions.${match[0]}`, { defaultValue: value })
    : value;
}
export function walletSourceTitle(
  source: { kind: string; title: string },
  t?: Translator,
) {
  if (source.kind === "topup" && source.title === "Refunded top-up")
    return activityKindLabel("topup_takeback", t) ?? source.title;
  return sourceTitles.get(source.kind) === source.title && t
    ? t(`wallet:sourceTitles.${source.kind}`, { defaultValue: source.title })
    : source.title;
}
