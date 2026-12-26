import { createTranslator, type Translator } from "../i18n/runtime";
import { z } from "../validation";
export const jobStateSchema = z.enum([
  "pending",
  "running",
  "failed",
  "complete",
]);
export const jobSchema = z.object({
  id: z.string(),
  kind: z.string(),
  state: jobStateSchema,
  attempts: z.number().int(),
  max_attempts: z.number().int(),
  retry_generation: z.number().int(),
  error_code: z.string(),
  created_at: z.string(),
  available_at: z.string(),
  lease_until: z.string().nullable(),
  retryable: z.boolean(),
});
export const listingSchema = z.object({
  items: z.array(jobSchema),
  next: z.string(),
});
const item = z.object({
  label: z.string(),
  state: z.string(),
  href: z.string(),
  at: z.string(),
  person: z.string().optional(),
});
export const overviewSchema = z.object({
  withdrawals: z
    .array(
      z.object({
        portal: z.enum(["customer", "booster"]),
        state: z.string(),
        count: z.number().int().nonnegative(),
        amount_minor: z.string().regex(/^\d+$/),
        oldest_at: z.string().nullable(),
        href: z.string(),
      }),
    )
    .default([]),
  observed_at: z.string(),
  cards: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      count: z.number().int().nonnegative(),
      detail: z.string(),
      href: z.string(),
    }),
  ),
  requests: z.array(item),
  sessions: z.array(item),
  jobs: z.array(jobSchema),
  oldest_runnable_at: z.string().nullable(),
});
export type Job = z.infer<typeof jobSchema>;
export function kindLabel(
  kind: string,
  t: Translator = createTranslator("en"),
) {
  switch (kind) {
    case "payments.invoice":
      return t("operations:copy.cryptoInvoiceCreation", {
        defaultValue: "Crypto invoice creation",
      });
    case "payments.reconcile":
      return t("operations:copy.paymentEvidenceReconciliation", {
        defaultValue: "Payment evidence reconciliation",
      });
    case "payments.refund":
      return t("operations:copy.approvedCustomerRefund", {
        defaultValue: "Approved customer refund",
      });
    case "payments.payout":
      return t("operations:copy.approvedSellerPayout", {
        defaultValue: "Approved seller payout",
      });
    case "payments.seller_obligation":
      return t("operations:copy.sellerPayoutEligibilityReview", {
        defaultValue: "Seller payout eligibility review",
      });
    case "payments.outgoing_reconcile":
      return t("operations:copy.refundAndPayoutEvidenceReconciliation", {
        defaultValue: "Refund and payout evidence reconciliation",
      });
    case "news.publish":
      return t("operations:copy.publishAReviewedScheduledArticle", {
        defaultValue: "Scheduled article publication",
      });
    case "system.ping":
      return t("operations:copy.workerConnectivityCheck", {
        defaultValue: "Worker connectivity check",
      });
    case "identity.email":
      return t("operations:copy.signInOrSecurityEmail", {
        defaultValue: "Sign-in or security email",
      });
    case "activity.email":
      return t("operations:copy.accountActivityEmail", {
        defaultValue: "Account activity email",
      });
    case "media.scan":
      return t("operations:copy.privateImageSafetyCheck", {
        defaultValue: "Private image safety check",
      });
    case "availability.changed":
      return t("operations:copy.availabilityUpdate", {
        defaultValue: "Availability update",
      });
    case "availability.fanout":
      return t("operations:copy.matchingAvailabilityAlerts", {
        defaultValue: "Matching availability alerts",
      });
    case "availability.email":
      return t("operations:copy.availabilityEmail", {
        defaultValue: "Availability email",
      });
    case "supplier.price_sync":
      return t("operations:copy.supplierPriceCheck", {
        defaultValue: "Supplier price check",
      });
    case "telegram.alert":
      return t("operations:copy.telegramAlert", {
        defaultValue: "Telegram alert",
      });
    default:
      return t("operations:copy.unsupportedBackgroundTask", {
        defaultValue: "Unsupported background task",
      });
  }
}
export function stateLabel(
  state: z.infer<typeof jobStateSchema>,
  t: Translator = createTranslator("en"),
) {
  switch (state) {
    case "pending":
      return t("operations:copy.scheduled", { defaultValue: "Scheduled" });
    case "running":
      return t("operations:copy.running", { defaultValue: "Running" });
    case "failed":
      return t("operations:copy.needsAttention", {
        defaultValue: "Needs attention",
      });
    case "complete":
      return t("operations:copy.complete", { defaultValue: "Complete" });
  }
}
export function failureLabel(
  code: string,
  t: Translator = createTranslator("en"),
) {
  switch (code) {
    case "":
      return t("operations:copy.noRecordedFailure", {
        defaultValue: "No recorded failure",
      });
    case "handler_failed":
      return t("operations:copy.theTaskCouldNotFinishSuccessfully", {
        defaultValue: "The task could not finish successfully.",
      });
    case "lease_exhausted":
      return t(
        "operations:copy.workerClaimsExpiredAndExhaustedTheAutomaticRetryAllowance",
        {
          defaultValue:
            "Worker claims expired and exhausted the automatic retry allowance.",
        },
      );
    default:
      return t("operations:copy.anInternalFailureNeedsOperatorInvestigation", {
        defaultValue: "An internal failure needs operator investigation.",
      });
  }
}
