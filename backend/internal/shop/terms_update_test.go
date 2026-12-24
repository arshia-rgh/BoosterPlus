package shop

import (
	"slices"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
)

func TestReplaceTermsOnlyTouchesTheKnownOldText(t *testing.T) {
	t.Parallel()
	approved := resale.ShopAgreementDefaults()
	keep := Policy{DeliveryTerms: "Delivery stays.", CancellationTerms: "Cancellation stays.", ReservationMinutes: 30}
	want := keep
	want.RefundTerms, want.Fees, want.ReviewTerms = approved["refund_terms"], approved["fees"], approved["review_terms"]

	old := keep
	old.RefundTerms, old.Fees = oldRefundTerms, oldFees
	replaced, other := replaceTerms(&old)
	if old != want || !slices.Equal(replaced, []string{"refund_terms", "fees", "review_terms"}) || len(other) != 0 {
		t.Fatal("old terms not replaced exactly", replaced, other)
	}
	if replaced, other = replaceTerms(&old); old != want || len(replaced)+len(other) != 0 {
		t.Fatal("approved terms changed again", replaced, other)
	}

	custom := want
	custom.RefundTerms, custom.Fees = oldRefundTerms+" ", ""
	before := custom.RefundTerms
	replaced, other = replaceTerms(&custom)
	if custom.RefundTerms != before || custom.Fees != approved["fees"] || !slices.Equal(replaced, []string{"fees"}) || !slices.Equal(other, []string{"refund_terms"}) {
		t.Fatal("other wording replaced or an empty field left", replaced, other)
	}
	if !strings.Contains(oldRefundTerms, "original crypto asset") || strings.Contains(approved["refund_terms"], "original crypto asset") {
		t.Fatal("old and approved refund terms are mixed up")
	}
}
