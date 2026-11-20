import { createTranslator, type Translator } from "../i18n/runtime";
export function roleLabel(
  value: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      ["customer", t("admin:roles.customer", { defaultValue: "customer" })],
      ["booster", t("admin:roles.booster", { defaultValue: "booster" })],
      [
        "administrator",
        t("admin:roles.administrator", { defaultValue: "administrator" }),
      ],
      ["owner", t("admin:roles.owner", { defaultValue: "owner" })],
      ["support", t("admin:roles.support", { defaultValue: "support" })],
      ["media", t("admin:roles.media", { defaultValue: "media" })],
    ]).get(value) ?? t("admin:labels.unknown", { defaultValue: "Unknown" })
  );
}
export function portalLabel(
  value: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      ["customer", t("admin:portals.customer", { defaultValue: "customer" })],
      ["booster", t("admin:portals.booster", { defaultValue: "booster" })],
      ["admin", t("admin:portals.admin", { defaultValue: "admin" })],
    ]).get(value) ?? t("admin:labels.unknown", { defaultValue: "Unknown" })
  );
}
export function directoryState(
  value: string,
  t: Translator = createTranslator("en"),
  titleCase = false,
) {
  const label =
    new Map([
      ["pending", t("admin:states.pending", { defaultValue: "pending" })],
      ["uploaded", t("admin:states.uploaded", { defaultValue: "uploaded" })],
      ["queued", t("admin:states.queued", { defaultValue: "queued" })],
      ["ready", t("admin:states.ready", { defaultValue: "ready" })],
      ["rejected", t("admin:states.rejected", { defaultValue: "rejected" })],
      ["deleted", t("admin:states.deleted", { defaultValue: "deleted" })],
      ["active", t("admin:states.active", { defaultValue: "active" })],
      [
        "suppressed",
        t("admin:states.suppressed", { defaultValue: "suppressed" }),
      ],
      [
        "unsubscribed",
        t("admin:states.unsubscribed", { defaultValue: "unsubscribed" }),
      ],
      ["sending", t("admin:states.sending", { defaultValue: "sending" })],
      ["sent", t("admin:states.sent", { defaultValue: "sent" })],
      ["failed", t("admin:states.failed", { defaultValue: "failed" })],
      ["skipped", t("admin:states.skipped", { defaultValue: "skipped" })],
      ["cancelled", t("admin:states.cancelled", { defaultValue: "cancelled" })],
      ["delivered", t("admin:states.delivered", { defaultValue: "delivered" })],
      ["retrying", t("admin:states.retrying", { defaultValue: "retrying" })],
    ]).get(value) ?? t("admin:labels.unknown", { defaultValue: "Unknown" });
  return titleCase ? label.charAt(0).toUpperCase() + label.slice(1) : label;
}

/** Fixed server reasons; never expose a reason code as customer-facing prose. */
export function suppressionReason(
  value: string,
  t: Translator = createTranslator("en"),
) {
  if (value === "identity_changed")
    return t("admin:labels.identityChanged", {
      defaultValue: "Account identity changed",
    });
  if (value === "privacy_erasure")
    return t("admin:labels.privacyErasure", {
      defaultValue: "Privacy erasure",
    });
  if (value === "staff_review")
    return t("admin:labels.staffReview", { defaultValue: "Staff review" });
  return t("admin:labels.unknown", { defaultValue: "Unknown" });
}
