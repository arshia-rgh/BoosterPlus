package shop

import "testing"

func TestSupplierErrorsRemainCustomerProcessingUntilStaffDecision(t *testing.T) {
	for _, state := range []string{"failed", "cancelled", "retryable", "held", "unresolved", "partial", "rejected", "refund", "unknown-future-state"} {
		projected, delayed := supplierCustomerState(state)
		if projected != "pending" || !delayed {
			t.Fatal("upstream failure exposed as final customer failure", state)
		}
	}
	for _, state := range []string{"pending", "checking", "sending"} {
		projected, delayed := supplierCustomerState(state)
		if projected != "pending" || delayed {
			t.Fatal("ordinary processing changed", state)
		}
	}
	for _, state := range []string{"completed", "awaiting_payment"} {
		projected, delayed := supplierCustomerState(state)
		if projected != state || delayed {
			t.Fatal("verified outcome changed", state)
		}
	}
}
