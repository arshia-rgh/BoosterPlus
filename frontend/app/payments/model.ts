import type { Translator } from "../i18n/runtime";
const copy = (t: Translator | undefined, key: string, value: string) =>
  t ? t(key, { defaultValue: value }) : value;
import { z } from "../validation";
export const routeSchema = z.object({
  selection: z.enum(["provider", "wallet"]).optional(),
  code: z.string(),
  label: z.string(),
  network: z.string(),
});
export const remedySchema = z.object({
  cancellation: z.string(),
  partial_work: z.string(),
  no_show: z.string(),
  missed_target: z.string(),
  refund_basis: z.string(),
  refund_fees: z.string(),
  dispute_hours: z.number().int(),
  appeal_hours: z.number().int(),
  max_appeals: z.number().int(),
});
export const remedyLabels = [
  ["cancellation", "Cancellation terms"],
  ["partial_work", "Partial work terms"],
  ["no_show", "No-show terms"],
  ["missed_target", "Missed target terms"],
  ["refund_basis", "Refund calculation terms"],
  ["refund_fees", "Refund fee terms"],
] as const;
export function getRemedyLabels(t?: Translator) {
  return remedyLabels.map(
    ([key, label]) =>
      [key, copy(t, `payments:remedies.${key}`, label)] as const,
  );
}
export const emptyRemedies = {
  cancellation: "",
  partial_work: "",
  no_show: "",
  missed_target: "",
  refund_basis: "",
  refund_fees: "",
  dispute_hours: 0,
  appeal_hours: 0,
  max_appeals: 0,
};
export const policySchema = z.object({
  method: z.literal("wallet").optional(),
  remedies: remedySchema.nullable(),
  label: z.string(),
  text: z.string(),
  currencies: z.array(z.string()),
  routes: z.array(routeSchema),
  fee_mode: z.string(),
  rate_mode: z.string(),
  window_minutes: z.number().int(),
});
export type Policy = z.infer<typeof policySchema>;
const publishedSchema = z.object({ id: z.string(), data: policySchema });
// A stored or compromised API response must not turn payment links into arbitrary navigation.
export function safeCheckout(value: string): boolean {
  if (value === "") return true;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === "nowpayments.io" &&
      url.port === "" &&
      url.username === "" &&
      url.password === "" &&
      url.pathname === "/payment/" &&
      url.hash === "" &&
      /^[1-9][0-9]{0,31}$/.test(url.searchParams.get("iid") ?? "") &&
      [...url.searchParams.keys()].length === 1
    );
  } catch {
    return false;
  }
}
// New fields have closed defaults for rolling responses; absent evidence never
// produces an address or a native payment instruction.
export const depositSchema = z.object({
  payment_id: z.string().regex(/^[1-9][0-9]{0,31}$/),
  address: z.string().regex(/^[a-zA-Z0-9_-]{8,256}$/),
  memo: z
    .string()
    .max(128)
    .regex(/^[\x20-\x7e]*$/),
  amount: z
    .string()
    .max(200)
    .refine((value) => {
      const parts = value.split(".");
      return (
        parts.length <= 2 &&
        /^(0|[1-9][0-9]*)$/.test(parts[0] ?? "") &&
        (parts.length === 1 || /^[0-9]+$/.test(parts[1] ?? ""))
      );
    }),
  currency: z.string(),
  network: z.string(),
  expires_at: z.iso.datetime({ offset: true }),
  checked_at: z.iso.datetime({ offset: true }),
  valid_until: z.iso.datetime({ offset: true }),
  qr: z
    .string()
    .max(30000)
    .regex(/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/),
});
export const attemptSchema = z.object({
  native_checkout: z.boolean().default(false),
  instruction_status: z
    .enum([
      "not_applicable",
      "preparing",
      "ready",
      "refreshing",
      "expired",
      "review_required",
      "closed",
    ])
    .default("not_applicable"),
  deposit: depositSchema.nullable().default(null),
  id: z.string(),
  order_id: z.string(),
  state: z.string(),
  issue: z.string(),
  currency: z.string(),
  amount_minor: z.string(),
  route: routeSchema,
  policy: publishedSchema,
  checkout_url: z.string().refine(safeCheckout),
  created_at: z.string(),
  expires_at: z.string(),
});
export const receiptSchema = z.object({
  wallet_funding: z
    .object({
      cash_minor: z.string().regex(/^\d+$/),
      promo_minor: z.string().regex(/^\d+$/),
      entry_id: z.string(),
    })
    .optional(),
  refundable_amount: z.string().optional(),
  id: z.string(),
  state: z.string(),
  currency: z.string(),
  network: z.string(),
  amount: z.string(),
  allocated_currency: z.string(),
  allocated_minor: z.string(),
  created_at: z.string(),
});
export const historySchema = z.object({
  server_time: z.string().default(""),
  enabled: z.boolean(),
  policy: publishedSchema.nullable(),
  attempts: z.array(attemptSchema),
  receipts: z.array(receiptSchema),
});
export const settingsSchema = z.object({
  outgoing_enabled: z.boolean().optional(),
  // The last policy save or publish (#570 "Saved [date]").
  updated_at: z.iso.datetime({ offset: true }).optional(),
  version: z.number().int(),
  draft: policySchema,
  published: publishedSchema.nullable(),
  configured: z.boolean(),
  enabled: z.boolean(),
});
export type Settings = z.infer<typeof settingsSchema>;
export const incomingEvidenceSchema = z.object({
  payment_id: z.string(),
  state: z.string(),
  issue: z.string(),
  expected_amount: z.string(),
  received_amount: z.string(),
  currency: z.string(),
  network: z.string(),
  checked_at: z.string().nullable(),
  observed_at: z.string().nullable(),
  reading: z.boolean(),
});
export type IncomingEvidence = z.infer<typeof incomingEvidenceSchema>;
export const financeSchema = z.object({
  enabled: z.boolean(),
  next: z.string(),
  attempts: z.array(
    attemptSchema.extend({
      evidence: z.array(incomingEvidenceSchema),
      more_evidence: z.boolean(),
    }),
  ),
  records: z.array(
    z.object({
      id: z.string(),
      payment_id: z.string(),
      attempt_id: z.string(),
      // The order the record's attempt belongs to (card #570 board column).
      order_id: z.string().default(""),
      state: z.string(),
      issue: z.string(),
      checked_at: z.string(),
    }),
  ),
});
const descriptions = (t?: Translator) =>
  new Map([
    [
      "new",
      copy(
        t,
        "payments:model.preparingYourSecureCheckout",
        "Preparing your secure checkout.",
      ),
    ],
    [
      "creating",
      copy(
        t,
        "payments:model.requestingYourPaymentLinkKeepThisPage",
        "Requesting your payment link. Keep this page open.",
      ),
    ],
    [
      "uncertain",
      copy(
        t,
        "payments:model.thePaymentProviderHasNotConfirmedInvoice",
        "The payment provider has not confirmed invoice creation. We are reconciling it; do not create another payment.",
      ),
    ],
    [
      "awaiting_payment",
      copy(
        t,
        "payments:model.yourCheckoutIsReadyFollowTheInstructions",
        "Your checkout is ready. Follow the instructions on the secure payment page.",
      ),
    ],
    [
      "confirming",
      copy(
        t,
        "payments:model.fundsDetectedWaitingForTheProviderTo",
        "Funds detected. Waiting for the provider to finish processing.",
      ),
    ],
    [
      "settled",
      copy(
        t,
        "payments:model.paymentVerifiedAndAllocatedToYourOrder",
        "Payment verified and allocated to your order.",
      ),
    ],
    [
      "closed",
      copy(
        t,
        "payments:model.thisCheckoutIsClosedDoNotPay",
        "This checkout is closed. Do not pay using an old link.",
      ),
    ],
    [
      "exception",
      copy(
        t,
        "payments:model.thisPaymentNeedsFinancialReviewContactSupport",
        "This payment needs financial review. Contact support before sending more funds.",
      ),
    ],
    [
      "underpaid",
      copy(
        t,
        "payments:model.theReceivedAmountIsInsufficientContactSupport",
        "The received amount is insufficient. Contact support before sending more funds.",
      ),
    ],
    [
      "overpaid",
      copy(
        t,
        "payments:model.yourOrderIsPaidTheExtraAmount",
        "Your order is paid. The extra amount is recorded for financial review.",
      ),
    ],
    [
      "network_review",
      copy(
        t,
        "payments:model.fundsWereReportedWeReVerifyingTheirNetwork",
        "Funds were reported. We’re verifying their network before completing your receipt. Do not pay again; contact support if you need help.",
      ),
    ],
    [
      "wrong_route",
      copy(
        t,
        "payments:model.fundsWereReportedInADifferentAsset",
        "Funds were reported in a different asset or network. Financial review is required.",
      ),
    ],
    [
      "timing_review",
      copy(
        t,
        "payments:model.fundsWereFirstDetectedAfterTheLocal",
        "Funds were first detected after the local checkout window. Financial review is required.",
      ),
    ],
    [
      "retired_contract",
      copy(
        t,
        "payments:model.fundsArrivedForAClosedAgreementThe",
        "Funds arrived for a closed agreement. The order has not been reactivated.",
      ),
    ],
    [
      "duplicate_payment",
      copy(
        t,
        "payments:model.anotherPaymentAlreadyFundedThisAgreementAdditional",
        "Another payment already funded this agreement. Additional funds require review.",
      ),
    ],
    [
      "payment_reversed",
      copy(
        t,
        "payments:model.theProviderReportedAReversalWorkIs",
        "The provider reported a reversal. Work is on hold for financial review.",
      ),
    ],
    [
      "invoice_uncertain",
      copy(
        t,
        "payments:model.nOWPaymentsDidNotReturnAConfirmedCheckout",
        "NOWPayments did not return a confirmed checkout link. We are checking whether an invoice was created. Do not start another payment; ask support here if you need help.",
      ),
    ],
  ]);
export function paymentMessage(state: string, issue = "", t?: Translator) {
  return (
    descriptions(t).get(issue) ||
    descriptions(t).get(state) ||
    copy(
      t,
      "payments:model.paymentInformationIsBeingReconciledContactSupport",
      "Payment information is being reconciled. Contact support if you need help.",
    )
  );
}

// R-085: the staff queue's wording, with the same facts as the customer's
// descriptions above but none of the customer's instructions.
const staffDescriptions = (t?: Translator) =>
  new Map([
    ["new", copy(t, "payments:staffLine.new", "Preparing checkout")],
    [
      "creating",
      copy(t, "payments:staffLine.creating", "Requesting the payment link"),
    ],
    [
      "uncertain",
      copy(
        t,
        "payments:staffLine.uncertain",
        "Invoice creation unconfirmed · reconciling",
      ),
    ],
    [
      "awaiting_payment",
      copy(
        t,
        "payments:staffLine.awaiting_payment",
        "Waiting for the customer to pay",
      ),
    ],
    [
      "confirming",
      copy(
        t,
        "payments:staffLine.confirming",
        "Funds detected · provider processing",
      ),
    ],
    [
      "settled",
      copy(
        t,
        "payments:staffLine.settled",
        "Verified and allocated to the order",
      ),
    ],
    ["closed", copy(t, "payments:staffLine.closed", "Checkout closed")],
    [
      "exception",
      copy(t, "payments:staffLine.exception", "Needs financial review"),
    ],
    [
      "underpaid",
      copy(
        t,
        "payments:staffLine.underpaid",
        "Underpaid · needs financial review",
      ),
    ],
    [
      "overpaid",
      copy(
        t,
        "payments:staffLine.overpaid",
        "Overpaid · order paid, extra recorded for review",
      ),
    ],
    [
      "network_review",
      copy(
        t,
        "payments:staffLine.network_review",
        "Funds reported · network being verified",
      ),
    ],
    [
      "wrong_route",
      copy(
        t,
        "payments:staffLine.wrong_route",
        "Different asset or network · needs financial review",
      ),
    ],
    [
      "timing_review",
      copy(
        t,
        "payments:staffLine.timing_review",
        "Arrived after the checkout window · needs review",
      ),
    ],
    [
      "retired_contract",
      copy(
        t,
        "payments:staffLine.retired_contract",
        "Funds for a closed agreement · order not reactivated",
      ),
    ],
    [
      "duplicate_payment",
      copy(
        t,
        "payments:staffLine.duplicate_payment",
        "Agreement already funded · extra funds need review",
      ),
    ],
    [
      "payment_reversed",
      copy(
        t,
        "payments:staffLine.payment_reversed",
        "Provider reported a reversal · work on hold",
      ),
    ],
    [
      "invoice_uncertain",
      copy(
        t,
        "payments:staffLine.invoice_uncertain",
        "Invoice creation unconfirmed · checking",
      ),
    ],
  ]);

/**
 * The staff queue's line for a payment attempt (R-085): staff words, never
 * the customer's "Contact support". A known issue or state has its staff
 * line; otherwise the line says what staff must review.
 */
export function staffPaymentLine(
  state: string,
  issue: string,
  evidence: readonly { issue: string }[],
  t?: Translator,
) {
  const descriptions = staffDescriptions(t);
  const known = descriptions.get(issue) || descriptions.get(state);
  if (known) return known;
  const review = evidence.filter((item) => item.issue).length;
  if (!t)
    return review
      ? `Reconciling · ${String(review)} provider ${review === 1 ? "payment needs" : "payments need"} review`
      : `Reconciling · state ${state.replaceAll("_", " ")}`;
  return review
    ? t("payments:staffLine.reviewCount", {
        count: review,
        defaultValue_one:
          "Reconciling · {{count, number}} provider payment needs review",
        defaultValue_other:
          "Reconciling · {{count, number}} provider payments need review",
      })
    : t("payments:staffLine.unknownState", {
        defaultValue: "Reconciling · state {{state}}",
        state: state.replaceAll("_", " "),
      });
}

export function remedyText(
  value: z.infer<typeof remedySchema>,
  key: (typeof remedyLabels)[number][0],
): string {
  switch (key) {
    case "cancellation":
      return value.cancellation;
    case "partial_work":
      return value.partial_work;
    case "no_show":
      return value.no_show;
    case "missed_target":
      return value.missed_target;
    case "refund_basis":
      return value.refund_basis;
    case "refund_fees":
      return value.refund_fees;
  }
}
