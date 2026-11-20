import { orderKind } from "../orders/presentation";
import { createTranslator, type Translator } from "../i18n/runtime";
export function reportLabel(
  value: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      [
        "Account created (UTC)",
        t("reports:copy.accountCreatedUTC", {
          defaultValue: "Account created (UTC)",
        }),
      ],
      [
        "Account status",
        t("reports:copy.accountStatus", { defaultValue: "Account status" }),
      ],
      ["Action", t("reports:copy.action", { defaultValue: "Action" })],
      [
        "Actor account ID",
        t("reports:copy.actorAccountID", { defaultValue: "Actor account ID" }),
      ],
      [
        "Actor reference",
        t("reports:copy.actorReference", { defaultValue: "Actor reference" }),
      ],
      [
        "Actual restricted credit (USD cents)",
        t("reports:copy.actualRestrictedCreditUSDCents", {
          defaultValue: "Actual restricted credit (USD cents)",
        }),
      ],
      [
        "Actual wallet cash (USD cents)",
        t("reports:copy.actualWalletCashUSDCents", {
          defaultValue: "Actual wallet cash (USD cents)",
        }),
      ],
      ["Amount", t("reports:copy.amount", { defaultValue: "Amount" })],
      ["Audit ID", t("reports:copy.auditID", { defaultValue: "Audit ID" })],
      [
        "Audit events that occurred in [from, to), UTC. Metadata and private notes are excluded.",
        t(
          "reports:copy.auditEventsThatOccurredInFromToUTCMetadataAndPrivateNotesAreExcluded",
          {
            defaultValue:
              "Audit events that occurred in [from, to), UTC. Metadata and private notes are excluded.",
          },
        ),
      ],
      [
        "Authenticator enrolled",
        t("reports:copy.authenticatorEnrolled", {
          defaultValue: "Authenticator enrolled",
        }),
      ],
      [
        "Created (UTC)",
        t("reports:copy.createdUTC", { defaultValue: "Created (UTC)" }),
      ],
      ["Currency", t("reports:copy.currency", { defaultValue: "Currency" })],
      [
        "Current publication state",
        t("reports:copy.currentPublicationState", {
          defaultValue: "Current publication state",
        }),
      ],
      [
        "Current role",
        t("reports:copy.currentRole", { defaultValue: "Current role" }),
      ],
      [
        "Current state",
        t("reports:copy.currentState", { defaultValue: "Current state" }),
      ],
      [
        "Draft version",
        t("reports:copy.draftVersion", { defaultValue: "Draft version" }),
      ],
      [
        "Evidence state",
        t("reports:copy.evidenceState", { defaultValue: "Evidence state" }),
      ],
      [
        "Evidence updated (UTC)",
        t("reports:copy.evidenceUpdatedUTC", {
          defaultValue: "Evidence updated (UTC)",
        }),
      ],
      [
        "Execution state",
        t("reports:copy.executionState", { defaultValue: "Execution state" }),
      ],
      [
        "First recorded (UTC)",
        t("reports:copy.firstRecordedUTC", {
          defaultValue: "First recorded (UTC)",
        }),
      ],
      ["Game ID", t("reports:copy.gameID", { defaultValue: "Game ID" })],
      [
        "Game at purchase",
        t("reports:copy.gameAtPurchase", { defaultValue: "Game at purchase" }),
      ],
      ["Game slug", t("reports:copy.gameSlug", { defaultValue: "Game slug" })],
      ["Network", t("reports:copy.network", { defaultValue: "Network" })],
      [
        "Obligation ID",
        t("reports:copy.obligationID", { defaultValue: "Obligation ID" }),
      ],
      [
        "Obligation created (UTC)",
        t("reports:copy.obligationCreatedUTC", {
          defaultValue: "Obligation created (UTC)",
        }),
      ],
      [
        "Obligations created in [from, to), UTC; current execution state. Original obligations remain unchanged by seller settlement reviews. Actual wallet cash and restricted-credit columns show recorded USD cents only; blank means no wallet credit recorded. Historical external transfers retain their recorded currency and route. Pending obligations are not paid expenses; no conversion or net revenue total.",
        t(
          "reports:copy.obligationsCreatedInFromToUTCCurrentExecutionStateOriginalObligationsRemainUnchangedBySellerSettleme",
          {
            defaultValue:
              "Obligations created in [from, to), UTC; current execution state. Original obligations remain unchanged by seller settlement reviews. Actual wallet cash and restricted-credit columns show recorded USD cents only; blank means no wallet credit recorded. Historical external transfers retain their recorded currency and route. Pending obligations are not paid expenses; no conversion or net revenue total.",
          },
        ),
      ],
      [
        "Occurred (UTC)",
        t("reports:copy.occurredUTC", { defaultValue: "Occurred (UTC)" }),
      ],
      ["Order ID", t("reports:copy.orderID", { defaultValue: "Order ID" })],
      [
        "Original obligation amount",
        t("reports:copy.originalObligationAmount", {
          defaultValue: "Original obligation amount",
        }),
      ],
      ["Package", t("reports:copy.package", { defaultValue: "Package" })],
      [
        "Permanent slug",
        t("reports:copy.permanentSlug", { defaultValue: "Permanent slug" }),
      ],
      [
        "Published release ID",
        t("reports:copy.publishedReleaseID", {
          defaultValue: "Published release ID",
        }),
      ],
      [
        "Receipt ID",
        t("reports:copy.receiptID", { defaultValue: "Receipt ID" }),
      ],
      [
        "Receipts first recorded in [from, to), UTC; Exact order receipts in their recorded currency. Wallet receipts record a USD debit from the customer balance. No fiat conversion, net revenue or cross-currency total.",
        t(
          "reports:copy.receiptsFirstRecordedInFromToUTCExactOrderReceiptsInTheirRecordedCurrencyWalletReceiptsRecordAUSDDeb",
          {
            defaultValue:
              "Receipts first recorded in [from, to), UTC; Exact order receipts in their recorded currency. Wallet receipts record a USD debit from the customer balance. No fiat conversion, net revenue or cross-currency total.",
          },
        ),
      ],
      [
        "Records created in [from, to), UTC; current operational state at generation time. No financial recognition or revenue totals.",
        t(
          "reports:copy.recordsCreatedInFromToUTCCurrentOperationalStateAtGenerationTimeNoFinancialRecognitionOrRevenueTotal",
          {
            defaultValue:
              "Records created in [from, to), UTC; current operational state at generation time. No financial recognition or revenue totals.",
          },
        ),
      ],
      ["Service", t("reports:copy.service", { defaultValue: "Service" })],
      [
        "Staff account ID",
        t("reports:copy.staffAccountID", { defaultValue: "Staff account ID" }),
      ],
      [
        "Staff alias",
        t("reports:copy.staffAlias", { defaultValue: "Staff alias" }),
      ],
      [
        "State updated (UTC)",
        t("reports:copy.stateUpdatedUTC", {
          defaultValue: "State updated (UTC)",
        }),
      ],
      ["Target ID", t("reports:copy.targetID", { defaultValue: "Target ID" })],
      ["Type", t("reports:copy.type", { defaultValue: "Type" })],
      [
        "Updated (UTC)",
        t("reports:copy.updatedUTC", { defaultValue: "Updated (UTC)" }),
      ],
      ["Variant", t("reports:copy.variant", { defaultValue: "Variant" })],
      ["Version", t("reports:copy.version", { defaultValue: "Version" })],
      [
        "Working name (staff draft)",
        t("reports:copy.workingNameStaffDraft", {
          defaultValue: "Working name (staff draft)",
        }),
      ],
    ]).get(value) ?? value
  );
}
export function reportState(
  value: string,
  t: Translator = createTranslator("en"),
) {
  return (
    new Map([
      [
        "submitted",
        t("reports:states.submitted", { defaultValue: "submitted" }),
      ],
      [
        "needs_information",
        t("reports:states.needs_information", {
          defaultValue: "needs information",
        }),
      ],
      ["quoted", t("reports:states.quoted", { defaultValue: "quoted" })],
      [
        "awaiting_payment",
        t("reports:states.awaiting_payment", {
          defaultValue: "awaiting payment",
        }),
      ],
      ["queued", t("reports:states.queued", { defaultValue: "queued" })],
      [
        "in_progress",
        t("reports:states.in_progress", { defaultValue: "in progress" }),
      ],
      ["on_hold", t("reports:states.on_hold", { defaultValue: "on hold" })],
      [
        "completed",
        t("reports:states.completed", { defaultValue: "completed" }),
      ],
      ["rejected", t("reports:states.rejected", { defaultValue: "rejected" })],
      [
        "cancelled",
        t("reports:states.cancelled", { defaultValue: "cancelled" }),
      ],
      ["expired", t("reports:states.expired", { defaultValue: "expired" })],
      ["draft", t("reports:states.draft", { defaultValue: "draft" })],
      [
        "published",
        t("reports:states.published", { defaultValue: "published" }),
      ],
      ["paused", t("reports:states.paused", { defaultValue: "paused" })],
      ["archived", t("reports:states.archived", { defaultValue: "archived" })],
      ["active", t("reports:states.active", { defaultValue: "active" })],
      [
        "suspended",
        t("reports:states.suspended", { defaultValue: "suspended" }),
      ],
      [
        "confirmed",
        t("reports:states.confirmed", { defaultValue: "confirmed" }),
      ],
      ["detected", t("reports:states.detected", { defaultValue: "detected" })],
      ["reversed", t("reports:states.reversed", { defaultValue: "reversed" })],
      [
        "recipient_pending",
        t("reports:states.recipient_pending", {
          defaultValue: "destination needed",
        }),
      ],
      ["verified", t("reports:states.verified", { defaultValue: "verified" })],
      ["approved", t("reports:states.approved", { defaultValue: "approved" })],
      ["creating", t("reports:states.creating", { defaultValue: "creating" })],
      ["created", t("reports:states.created", { defaultValue: "created" })],
      [
        "verifying",
        t("reports:states.verifying", { defaultValue: "verifying" }),
      ],
      [
        "uncertain",
        t("reports:states.uncertain", { defaultValue: "uncertain" }),
      ],
      ["failed", t("reports:states.failed", { defaultValue: "failed" })],
      [
        "exception",
        t("reports:states.exception", { defaultValue: "exception" }),
      ],
    ]).get(value) ?? value
  );
}

/** Presentation only. The original report and downloaded JSON are never mutated. */
export function reportCell(
  value: string,
  key: string,
  t: Translator = createTranslator("en"),
  locale: import("../i18n/locale").Locale = "en",
) {
  if (locale === "en" || !value) return value;
  if (
    key === "kind" &&
    (value === "custom" ||
      value === "package" ||
      value === "account" ||
      value === "shop")
  )
    return orderKind(value, t);
  if (key === "state" || key === "status") return reportState(value, t);
  if (key === "mfa_enabled") {
    if (value === "true") return t("reports:copy.yes", { defaultValue: "Yes" });
    if (value === "false") return t("reports:copy.no", { defaultValue: "No" });
  }
  if (key === "role")
    return (
      new Map([
        ["owner", t("reports:copy.owner", { defaultValue: "Owner" })],
        [
          "administrator",
          t("reports:copy.administrator", { defaultValue: "Administrator" }),
        ],
        ["support", t("reports:copy.support", { defaultValue: "Support" })],
        ["media", t("reports:copy.media", { defaultValue: "Media" })],
      ]).get(value) ?? value
    );
  if (
    ["created_at", "updated_at"].includes(key) &&
    Number.isFinite(Date.parse(value))
  ) {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "long",
      timeZone: "UTC",
    }).format(new Date(value));
  }
  if (
    ["amount", "wallet_cash_minor", "wallet_promo_minor", "version"].includes(
      key,
    ) &&
    value.split(".").length <= 2 &&
    value.split(".").every((part) => /^\d+$/.test(part))
  ) {
    const [whole = "0", fraction] = value.split(".");
    const digits = new Intl.NumberFormat(locale, { useGrouping: false });
    const integer = new Intl.NumberFormat(locale).format(BigInt(whole));
    if (fraction === undefined) return integer;
    const separator =
      new Intl.NumberFormat(locale)
        .formatToParts(1.1)
        .find((part) => part.type === "decimal")?.value ?? ".";
    return (
      integer +
      separator +
      fraction.replace(/\d/g, (digit) => digits.format(BigInt(digit)))
    );
  }
  return value;
}
