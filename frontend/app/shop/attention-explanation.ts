import type { Translator } from "../i18n/runtime";

// Match the staff classification and the complete wording emitted by supply/attention.go.
const explanations = new Map(
  Object.entries({
    awaiting_payment:
      "Waiting for verified customer payment. Nothing has been purchased.",
    selecting:
      "Payment is verified. Current supplier offers are being compared; nothing has been purchased yet.",
    submitting:
      "The single purchase request is being sent. Wait for its result before taking any action.",
    in_progress:
      "The supplier accepted the order and is processing it. Status is checked automatically.",
    delivered:
      "The supplier confirmed complete delivery that matches this order.",
    resolved: "Staff have resolved this delivery.",
    supplier_rejected:
      "The supplier refused the purchase request, so this request bought nothing. It will not be sent again. Deliver it yourself and record the completed delivery, or mark the order failed with a reason the customer will see.",
    insufficient_balance:
      "The supplier refused the purchase because the supplier account balance was too low. It will not be sent again, even after funding. Deliver it yourself and record the completed delivery, or mark the order failed with a reason the customer will see.",
    supplier_failed:
      "The supplier reports this order as failed, cancelled or refunded. Confirm with the supplier that nothing was delivered before delivering it yourself.",
    outcome_uncertain:
      "A purchase request was sent but its result is unknown; the supplier may still deliver. Don’t deliver manually until the supplier confirms the outcome. Status checks are read-only.",
    partial_delivery:
      "The supplier delivered only part of the order. Confirm exactly what was delivered before delivering anything manually.",
    delivery_evidence_review:
      "The supplier reported completion, but the evidence does not match this order’s quantity or required codes. Verify delivery before completing or failing the order.",
    evidence_conflict:
      "Supplier evidence conflicts with this order (identity, duplicate orders or a changed final status). Review the diagnostics before any action.",
    after_staff_resolution:
      "New supplier evidence arrived after staff resolved this order. It was recorded but did not change the order. Review whether the customer received the item.",
    price_review:
      "The supplier price rose above this order’s purchase limit, so nothing was purchased. The customer is not charged again. Deliver it yourself and record the completed delivery, or mark the order failed.",
    supplier_cost_review:
      "The supplier charged more than this order’s purchase limit. The customer total is unchanged; the difference is PLAYORA’s cost. Review the charge.",
    product_review:
      "The selected offer could not be confirmed (unavailable, changed or unreadable), so nothing was purchased. Deliver it yourself and record the completed delivery, or mark the order failed.",
    eligibility_review:
      "No linked offer could be proven eligible for this customer’s accepted terms (for example, an account-country restriction). Nothing was purchased. Check the customer’s account, then deliver it yourself and record the completed delivery, or mark the order failed.",
    no_eligible_source:
      "No linked offer was available within this order’s price limit or purchasing permissions, so nothing was purchased. Deliver it yourself and record the completed delivery, or mark the order failed.",
    payment_or_case_review:
      "A payment hold or service case affects this order. Resolve it first; supplier evidence is retained.",
    not_submitted:
      "The single purchase request was stopped before it was sent (purchasing was paused or the supplier account check failed), so nothing was purchased. It will not be sent later. Deliver it yourself and record the completed delivery, or mark the order failed.",
    internal_error:
      "The order could not be prepared for purchase (saved delivery details or product data were invalid), so nothing was purchased. Deliver it yourself and record the completed delivery, or mark the order failed.",
    submission_already_claimed:
      "A purchase request was already claimed for this order by an earlier release. It will never be sent again. Confirm the outcome with the supplier before delivering it yourself.",
  }),
);

export function attentionExplanation(
  classification: string,
  value: string,
  t: Translator,
): string {
  return explanations.get(classification) === value
    ? t(`shop:supplierAttention.explanation.${classification}`, {
        defaultValue: value,
      })
    : value;
}
