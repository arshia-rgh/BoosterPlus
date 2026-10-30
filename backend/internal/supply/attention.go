package supply

import (
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
)

// AttentionView is the staff-only "needs attention" summary for one paid shop
// obligation. It separates the customer-visible status from the internal
// supplier outcome and never appears in any customer projection.
type AttentionView struct {
	Needed          bool       `json:"needed"`
	Classification  string     `json:"classification"`
	Explanation     string     `json:"explanation"`
	CustomerStatus  string     `json:"customer_status"`
	CreateClaimed   bool       `json:"create_claimed"`
	CreateClaimedAt *time.Time `json:"create_claimed_at,omitempty"`
	OutcomeKnown    bool       `json:"outcome_known"`
	DuplicateRisk   bool       `json:"duplicate_risk"`
	ProviderOrderID string     `json:"provider_order_id,omitempty"`
	ProviderStatus  string     `json:"provider_status,omitempty"`
	ErrorCode       string     `json:"error_code,omitempty"`
	HTTPStatus      int        `json:"http_status,omitempty"`
	UpdatedAt       time.Time  `json:"updated_at"`
}

type attentionCase struct {
	needed, known, risk bool
	text                string
}

// attentionCases explain each internal outcome and the safe next step. None
// of them permits another supplier purchase for the same obligation.
var attentionCases = map[string]attentionCase{
	"awaiting_payment":           {false, true, false, "Waiting for verified customer payment. Nothing has been purchased."},
	"selecting":                  {false, true, false, "Payment is verified. Current supplier offers are being compared; nothing has been purchased yet."},
	"submitting":                 {false, false, true, "The single purchase request is being sent. Wait for its result before taking any action."},
	"in_progress":                {false, true, true, "The supplier accepted the order and is processing it. Status is checked automatically."},
	"delivered":                  {false, true, false, "The supplier confirmed complete delivery that matches this order."},
	"resolved":                   {false, true, false, "Staff have resolved this delivery."},
	"supplier_rejected":          {true, true, false, "The supplier refused the purchase request, so this request bought nothing. It will not be sent again. Deliver it yourself and record the completed delivery, or mark the order failed with a reason the customer will see."},
	"insufficient_balance":       {true, true, false, "The supplier refused the purchase because the supplier account balance was too low. It will not be sent again, even after funding. Deliver it yourself and record the completed delivery, or mark the order failed with a reason the customer will see."},
	"supplier_failed":            {true, true, true, "The supplier reports this order as failed, cancelled or refunded. Confirm with the supplier that nothing was delivered before delivering it yourself."},
	"outcome_uncertain":          {true, false, true, "A purchase request was sent but its result is unknown; the supplier may still deliver. Don’t deliver manually until the supplier confirms the outcome. Status checks are read-only."},
	"partial_delivery":           {true, true, true, "The supplier delivered only part of the order. Confirm exactly what was delivered before delivering anything manually."},
	"delivery_evidence_review":   {true, true, true, "The supplier reported completion, but the evidence does not match this order’s quantity or required codes. Verify delivery before completing or failing the order."},
	"evidence_conflict":          {true, true, true, "Supplier evidence conflicts with this order (identity, duplicate orders or a changed final status). Review the diagnostics before any action."},
	"after_staff_resolution":     {true, true, true, "New supplier evidence arrived after staff resolved this order. It was recorded but did not change the order. Review whether the customer received the item."},
	"price_review":               {true, true, false, "The supplier price rose above this order’s purchase limit, so nothing was purchased. The customer is not charged again. Deliver it yourself and record the completed delivery, or mark the order failed."},
	"supplier_cost_review":       {true, true, true, "The supplier charged more than this order’s purchase limit. The customer total is unchanged; the difference is PLAYORA’s cost. Review the charge."},
	"product_review":             {true, true, false, "The selected offer could not be confirmed (unavailable, changed or unreadable), so nothing was purchased. Deliver it yourself and record the completed delivery, or mark the order failed."},
	"eligibility_review":         {true, true, false, "No linked offer could be proven eligible for this customer’s accepted terms (for example, an account-country restriction). Nothing was purchased. Check the customer’s account, then deliver it yourself and record the completed delivery, or mark the order failed."},
	"no_eligible_source":         {true, true, false, "No linked offer was available within this order’s price limit or purchasing permissions, so nothing was purchased. Deliver it yourself and record the completed delivery, or mark the order failed."},
	"payment_or_case_review":     {true, true, true, "A payment hold or service case affects this order. Resolve it first; supplier evidence is retained."},
	"not_submitted":              {true, true, false, "The single purchase request was stopped before it was sent (purchasing was paused or the supplier account check failed), so nothing was purchased. It will not be sent later. Deliver it yourself and record the completed delivery, or mark the order failed."},
	"internal_error":             {true, true, false, "The order could not be prepared for purchase (saved delivery details or product data were invalid), so nothing was purchased. Deliver it yourself and record the completed delivery, or mark the order failed."},
	"submission_already_claimed": {true, false, true, "A purchase request was already claimed for this order by an earlier release. It will never be sent again. Confirm the outcome with the supplier before delivering it yourself."},
}

// attentionView classifies the persisted obligation for staff. entry is the
// current supplier attempt when a route is selected.
func attentionView(rows resolutionRows, entry *ent.SupplierAttempt) AttentionView {
	out := AttentionView{CustomerStatus: customerStatus(rows)}
	code := "selecting"
	switch {
	case rows.work != nil && (rows.work.State == "completed" || rows.work.State == "failed") && (rows.purchase == nil || rows.purchase.Issue != "after_staff_resolution"):
		code = "resolved"
	case rows.purchase == nil && rows.plan != nil:
		out.UpdatedAt = rows.plan.UpdatedAt
		code = planAttention(rows.plan)
	case rows.purchase != nil:
		row := rows.purchase
		out.UpdatedAt = row.UpdatedAt
		out.CreateClaimed = row.PostClaimed || row.CreateClaimedAt != nil
		out.CreateClaimedAt = row.CreateClaimedAt
		out.ProviderStatus = row.ProviderStatus
		if row.ProviderID != nil {
			out.ProviderOrderID = *row.ProviderID
		}
		if entry != nil {
			out.ErrorCode, out.HTTPStatus = entry.ErrorCode, entry.HTTPStatus
		}
		code = purchaseAttention(row, entry)
	}
	if rows.work != nil && rows.work.State == "processing" && code != "resolved" {
		// Staff took over delivery; the obligation still needs their completion.
		out.Needed = true
	}
	value, ok := attentionCases[code]
	if !ok {
		value = attentionCases["outcome_uncertain"]
	}
	out.Classification, out.Explanation, out.OutcomeKnown = code, value.text, value.known
	out.Needed = out.Needed || value.needed
	out.DuplicateRisk = value.risk && out.CreateClaimed
	return out
}

func planAttention(plan *ent.SupplierRoutingPlan) string {
	switch plan.State {
	case "awaiting_payment":
		return "awaiting_payment"
	case "held":
		switch plan.Issue {
		case "eligibility_review":
			return "eligibility_review"
		case "recipient_review":
			return "internal_error"
		default:
			return "no_eligible_source"
		}
	default:
		return "selecting"
	}
}

func purchaseAttention(row *ent.SupplierPurchase, entry *ent.SupplierAttempt) string {
	switch row.Issue {
	case "":
	case "after_staff_resolution", "delivery_evidence_review", "supplier_cost_review", "payment_or_case_review", "price_review", "product_review", "submission_already_claimed":
		return row.Issue
	case "binding_invalid", "recipient_review":
		return "internal_error"
	case "create_not_sent":
		return "not_submitted"
	case "duplicate_provider_orders", "identity_mismatch", "terminal_state_changed", "search_limit_review", "previous_attempt_changed", "previous_attempt_pending", "request_evidence_review", "status_invalid":
		return "evidence_conflict"
	default:
		// create_uncertain, recovery_review, status/search unavailability and
		// not-yet-visible orders all mean the outcome is not known.
		if row.PostClaimed {
			return "outcome_uncertain"
		}
		return "product_review"
	}
	switch row.State {
	case "awaiting_payment":
		return "awaiting_payment"
	case "checking":
		if row.PostClaimed {
			return "outcome_uncertain"
		}
		return "selecting"
	case "sending":
		return "submitting"
	case "pending":
		return "in_progress"
	case "completed":
		return "delivered"
	case "partial":
		return "partial_delivery"
	case "failed", "retryable", "cancelled":
		if row.ProviderID == nil && entry != nil && entry.State == "rejected" {
			if entry.Disposition == "retry_balance" {
				return "insufficient_balance"
			}
			return "supplier_rejected"
		}
		return "supplier_failed"
	case "held":
		if !row.PostClaimed {
			return "product_review"
		}
		return "outcome_uncertain"
	default:
		return "outcome_uncertain"
	}
}

// customerStatus is exactly what the customer projection communicates.
func customerStatus(rows resolutionRows) string {
	if rows.work != nil && rows.work.State == "failed" {
		return "failed"
	}
	switch rows.order.State {
	case order.StateAwaitingPayment:
		return "awaiting_payment"
	case order.StateCompleted:
		return "completed"
	case order.StateCancelled, order.StateExpired, order.StateRejected:
		return "closed"
	case order.StateOnHold:
		return "on_hold"
	case order.StateSubmitted, order.StateNeedsInformation, order.StateQuoted, order.StateQueued, order.StateInProgress:
		return "processing"
	default:
		return "processing"
	}
}
