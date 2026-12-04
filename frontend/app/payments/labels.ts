import type { Translator } from "../i18n/runtime";
import { pillText } from "../ui/list-rows";
const states = new Map([
  ["new", "New"],
  ["creating", "Preparing"],
  ["uncertain", "Needs reconciliation"],
  ["awaiting_payment", "Awaiting payment"],
  ["confirming", "Verifying payment"],
  ["settled", "Paid"],
  ["closed", "Closed"],
  ["exception", "Needs review"],
  ["recipient_pending", "Destination needed"],
  ["verified", "Destination confirmed"],
  ["approved", "Approved"],
  ["issuing", "Preparing transfer"],
  ["awaiting_verification", "Provider authorization needed"],
  ["processing", "Processing"],
  ["confirmed", "Confirmed"],
  ["failed", "Failed"],
  ["cancelled", "Cancelled"],
  ["canceled", "Cancelled"],
  ["expired", "Expired"],
  ["pending", "Pending"],
  ["completed", "Completed"],
  ["running", "Running"],
  ["queued", "Queued"],
  ["retrying", "Retrying"],
  ["dead", "Needs attention"],
  ["review", "Needs review"],
  ["detected", "Funds detected"],
  ["allocated", "Allocated"],
  ["reversed", "Reversed"],
  ["waiting", "Waiting"],
  ["sending", "Sending"],
  ["finished", "Finished"],
  ["partially_paid", "Partially paid"],
  ["refunded", "Refunded"],
  ["cutover_unissued", "Unissued transfer retained for review"],
  ["resolved", "Resolved"],
]);
const issues = new Map([
  ["reference_mismatch", "Reference mismatch"],
  ["unknown_attempt", "Unknown payment attempt"],
  ["account_mismatch", "Account mismatch"],
  ["invoice_mismatch", "Invoice mismatch"],
  ["wrong_route", "Asset or network mismatch"],
  ["network_review", "Network review"],
  ["evidence_conflict", "Conflicting evidence"],
  ["payment_reversed", "Payment reversed"],
  ["funds_review", "Funds under review"],
  ["invalid_evidence", "Invalid evidence"],
  ["underpaid", "Underpaid"],
  ["overpaid", "Overpaid"],
  ["provider_unavailable", "Provider unavailable"],
  ["invoice_uncertain", "Invoice result unconfirmed"],
  ["deposit_uncertain", "Deposit instructions unconfirmed"],
  ["outgoing_uncertain", "Outgoing transfer unconfirmed"],
  ["unknown_outgoing", "Unknown outgoing transfer"],
  ["outgoing_mismatch", "Outgoing transfer mismatch"],
  ["outgoing_reference_mismatch", "Outgoing reference mismatch"],
  ["unissued_outgoing", "Outgoing transfer not issued"],
  ["invalid_outgoing", "Invalid outgoing evidence"],
  ["superseded_outgoing", "Superseded outgoing transfer"],
  ["wallet_cutover_review", "Wallet transition review"],
  ["invoice_terms_mismatch", "Invoice terms mismatch"],
  ["price_mismatch", "Price mismatch"],
  ["duplicate_funds", "Duplicate funds"],
  ["local_expiry", "Checkout deadline passed"],
  ["provider_closed", "Provider closed checkout"],
  ["checkout_expired", "Checkout expired"],
  ["none", "No issue recorded"],
]);
const events = new Map([
  ["review_updated", "review updated"],
  ["wallet_conversion_offered", "Wallet conversion offered"],
  ["wallet_conversion_accepted", "Wallet conversion accepted"],
  ["recipient_confirmed", "Destination confirmed"],
  ["approved", "Approved"],
  ["manual_confirmed", "Manual transfer recorded"],
  ["cancelled", "Cancelled"],
  ["seller_settlement_reviewed", "Seller settlement reviewed"],
  ["amount_amended", "Amount amended"],
  ["wallet_cutover_review", "Wallet transition review"],
  ["obligation_created", "Obligation recorded"],
  ["uncertain", "Result unconfirmed"],
  ["created", "Created"],
  ["shop_refund_after_failure", "Refund after delivery failure"],
  ["proposed", "Proposed"],
  ["wallet_credited", "Wallet credited"],
  ["confirmed", "Confirmed"],
  ["failed", "Failed"],
  ["processing", "Processing"],
  ["awaiting_verification", "Provider authorization needed"],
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
      ? t(`payments:${group}.${key}`, { defaultValue: value })
      : value
    : t
      ? t(
          fallback === "Update"
            ? "payments:labels.update"
            : "payments:labels.review",
          { defaultValue: fallback },
        )
      : fallback;
}
export const paymentStateLabel = (state: string, t?: Translator) =>
  label(states, "states", state, t);
/** A known state's label; any other provider value, in sentence case (AB1). */
export const paymentStateWords = (state: string, t?: Translator) =>
  pillText(states.has(state) ? paymentStateLabel(state, t) : state);
/** A known issue's label; any other provider value, in sentence case (AB1). */
export const paymentIssueWords = (issue: string, t?: Translator) =>
  pillText(issues.has(issue) ? paymentIssueLabel(issue, t) : issue);
export const paymentIssueLabel = (issue: string, t?: Translator) =>
  label(issues, "issues", issue || "none", t);
/** A known action's label; any other value, in sentence case (AB1). */
export const transferEventWords = (event: string, t?: Translator) =>
  pillText(events.has(event) ? transferEventLabel(event, t) : event);
export const transferEventLabel = (event: string, t?: Translator) =>
  label(events, "events", event, t, "Update");
