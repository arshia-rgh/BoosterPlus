import { createTranslator, type Translator } from "../i18n/runtime";
export function productStateLabel(
  value: string,
  t: Translator = createTranslator("en", undefined, "shop"),
  fallback?: string,
) {
  switch (value) {
    case "":
      return t("shop:labels.productState.all", { defaultValue: "All states" });
    case "draft":
      return t("shop:labels.productState.draft", { defaultValue: "Draft" });
    case "published":
      return t("shop:labels.productState.published", {
        defaultValue: "Published",
      });
    case "paused":
      return t("shop:labels.productState.paused", {
        defaultValue: "Paused by staff",
      });
    case "archived":
      return t("shop:labels.productState.archived", {
        defaultValue: "Archived",
      });
    default:
      return fallback ?? value.replaceAll("_", " ");
  }
}
export function productActionVerb(
  value: string,
  t: Translator = createTranslator("en", undefined, "shop"),
) {
  switch (value) {
    case "pause":
      return t("shop:labels.actionVerb.pause", { defaultValue: "pause" });
    case "resume":
      return t("shop:labels.actionVerb.resume", { defaultValue: "resume" });
    case "restore":
      return t("shop:labels.actionVerb.restore", { defaultValue: "restore" });
    case "archive":
      return t("shop:labels.actionVerb.archive", { defaultValue: "archive" });
    default:
      return value;
  }
}
export function productActionLabel(
  value: string,
  t: Translator = createTranslator("en", undefined, "shop"),
  fallback?: string,
) {
  switch (value) {
    case "restore":
      return t("shop:labels.productAction.restore", {
        defaultValue: "Restore product",
      });
    case "pause":
      return t("shop:labels.productAction.pause", {
        defaultValue: "Pause product",
      });
    case "archive":
      return t("shop:labels.productAction.archive", {
        defaultValue: "Archive product",
      });
    case "resume":
      return t("shop:labels.productAction.resume", {
        defaultValue: "Resume product",
      });
    default:
      return fallback ?? value.replaceAll("_", " ");
  }
}
export function deliveryStateLabel(
  value: string,
  t: Translator = createTranslator("en", undefined, "shop"),
  fallback?: string,
) {
  switch (value) {
    case "":
      return t("shop:labels.deliveryState.all", {
        defaultValue: "Not claimed",
      });
    case "claimed":
      return t("shop:labels.deliveryState.claimed", {
        defaultValue: "claimed",
      });
    case "processing":
      return t("shop:labels.deliveryState.processing", {
        defaultValue: "processing",
      });
    case "held":
      return t("shop:labels.deliveryState.held", { defaultValue: "held" });
    case "submitted":
      return t("shop:labels.deliveryState.submitted", {
        defaultValue: "submitted",
      });
    case "completed":
      return t("shop:labels.deliveryState.completed", {
        defaultValue: "completed",
      });
    case "failed":
      return t("shop:labels.deliveryState.failed", { defaultValue: "failed" });
    case "pending":
      return t("shop:labels.deliveryState.pending", {
        defaultValue: "pending",
      });
    case "checking":
      return t("shop:labels.deliveryState.checking", {
        defaultValue: "checking",
      });
    case "sending":
      return t("shop:labels.deliveryState.sending", {
        defaultValue: "sending",
      });
    case "unresolved":
      return t("shop:labels.deliveryState.unresolved", {
        defaultValue: "unresolved",
      });
    case "retryable":
      return t("shop:labels.deliveryState.retryable", {
        defaultValue: "retryable",
      });
    case "partial":
      return t("shop:labels.deliveryState.partial", {
        defaultValue: "partial",
      });
    case "cancelled":
      return t("shop:labels.deliveryState.cancelled", {
        defaultValue: "cancelled",
      });
    case "awaiting_payment":
      return t("shop:labels.deliveryState.awaiting_payment", {
        defaultValue: "awaiting payment",
      });
    default:
      return fallback ?? value.replaceAll("_", " ");
  }
}
/** Localize a known state without changing canonical map keys or fallback behavior. */
export function translatedLabel<Key extends string>(
  labels: ReadonlyMap<Key, string>,
  key: Key,
  prefix: string,
  t: Translator,
): string | undefined {
  const label = labels.get(key);
  return label === undefined
    ? undefined
    : t(`${prefix}.${key}`, { defaultValue: label });
}
