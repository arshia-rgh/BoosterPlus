package shop

import "testing"

func TestSupplierErrorsRemainCustomerProcessingUntilStaffDecision(t *testing.T) {
	for _, state := range []string{"failed", "cancelled", "retryable", "held", "unresolved", "partial"} {
		projected, delayed := supplierCustomerState(state)
		if projected != "pending" || !delayed {
			t.Fatal("upstream failure exposed as final customer failure", state)
		}
	}
	for _, state := range []string{"pending", "completed", "awaiting_payment", "checking"} {
		projected, delayed := supplierCustomerState(state)
		if projected != state || delayed {
			t.Fatal("ordinary delivery changed", state)
		}
	}
}
