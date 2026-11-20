import type { Translator } from "../i18n/runtime";
const topupStates = new Map([
  ["new", "Preparing your invoice"],
  ["creating", "Preparing your invoice"],
  ["awaiting_payment", "Awaiting payment"],
  ["confirming", "Verifying payment"],
  ["settled", "Credited to wallet"],
  ["review", "Finance review"],
  ["terms_review", "Finance review of invoice terms"],
  ["uncertain", "Checking invoice with NOWPayments"],
  ["failed", "Failed"],
  ["expired", "Expired"],
]);
const withdrawalStates = new Map([
  ["pending", "Held for review"],
  ["processing", "Staff handling withdrawal"],
  ["completed", "Withdrawal completed"],
  ["failed", "Failed · hold released"],
]);
const depositStates = new Map([
  ["new", "Preparing invoice"],
  ["creating", "Preparing invoice"],
  ["awaiting_payment", "Awaiting payment"],
  ["confirming", "Verifying payment"],
  ["settled", "Credited"],
  ["review", "Finance review"],
  ["uncertain", "Needs investigation"],
  ["terms_review", "Terms review"],
  ["failed", "Failed"],
  ["expired", "Expired"],
]);
const activityKinds = new Map([
  ["purchase", "Purchase"],
  ["refund", "Refund"],
  ["topup", "Wallet top-up"],
  ["seller_proceeds", "Account sale proceeds"],
  ["booster_earnings", "Boost earnings"],
  ["grant", "Spending credit"],
  ["withdrawal_hold", "Withdrawal requested"],
  ["withdrawal_capture", "Withdrawal sent"],
  ["withdrawal_completed", "Withdrawal sent"],
  ["withdrawal_release", "Withdrawal hold released"],
  ["legacy_refund", "Historical refund"],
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
  fallback = "Needs review",
) {
  const value = values.get(key);
  return value
    ? t
      ? t(`wallet:${group}.${key}`, { defaultValue: value })
      : value
    : t
      ? t(
          fallback === "Wallet activity"
            ? "wallet:labels.activity"
            : "wallet:labels.review",
          { defaultValue: fallback },
        )
      : fallback;
}
export const topupLabel = (state: string, t?: Translator) =>
  label(topupStates, "topupStates", state, t);
export const withdrawalLabel = (state: string, t?: Translator) =>
  label(withdrawalStates, "withdrawalStates", state, t);
export const depositLabel = (state: string, t?: Translator) =>
  label(depositStates, "depositStates", state, t);
export const activityKindLabel = (kind: string, t?: Translator) =>
  label(activityKinds, "activityKinds", kind, t, "Wallet activity");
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
  const known = sourceTitles.get(source.kind);
  return known === source.title && t
    ? t(`wallet:sourceTitles.${source.kind}`, { defaultValue: source.title })
    : source.title;
}
