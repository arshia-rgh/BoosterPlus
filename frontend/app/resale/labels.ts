import type { Translator } from "../i18n/runtime";
const states = new Map([
  ["draft", "draft"],
  ["published", "published"],
  ["reserved", "reserved"],
  ["sold", "sold"],
  ["withdrawn", "withdrawn"],
  ["offered", "offered"],
  ["accepted", "accepted"],
  ["declined", "declined"],
  ["expired", "expired"],
  ["superseded", "superseded"],
  ["pending", "pending"],
  ["delivered", "delivered"],
  ["acknowledged", "acknowledged"],
  ["cancelled", "cancelled"],
  ["missing", "missing"],
  ["unknown", "needs review"],
]);
const statusLabels = new Map([
  ["offered", "Offered"],
  ["accepted", "Accepted"],
  ["declined", "Declined"],
  ["withdrawn", "Withdrawn"],
  ["superseded", "Superseded"],
  ["pending", "Pending"],
  ["delivered", "Delivered"],
  ["acknowledged", "Acknowledged"],
]);
/** An account’s state; its status pill gives it the capital. */
export function resaleState(value: string, t?: Translator) {
  const label = states.get(value);
  const key = label ? value : "unknown";
  const fallback = label ?? "needs review";
  return t ? t(`resale:states.${key}`, { defaultValue: fallback }) : fallback;
}
/** An offer's or transfer's state as a status label: "Offered". */
export function resaleStatus(value: string, t: Translator) {
  const label = statusLabels.get(value);
  return t(`resale:statusLabels.${label ? value : "unknown"}`, {
    defaultValue: label ?? "Needs review",
  });
}
