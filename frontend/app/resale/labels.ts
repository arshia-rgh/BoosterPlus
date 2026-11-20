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
export function resaleState(value: string, t?: Translator) {
  const label = states.get(value);
  const key = label ? value : "unknown";
  const fallback = label ?? "needs review";
  return t ? t(`resale:states.${key}`, { defaultValue: fallback }) : fallback;
}
