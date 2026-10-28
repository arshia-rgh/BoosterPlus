package supply

import (
	"context"
	"errors"
	"fmt"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestResolutionPaymentEvidenceDoesNotHideReadFailures(t *testing.T) {
	for _, err := range []error{ErrConflict, identity.ErrForbidden, &ent.NotFoundError{}} {
		blocked, result := resolutionPaymentBlock(fmt.Errorf("evidence: %w", err))
		if blocked != "payment_or_order_hold" || result != nil {
			t.Fatal("expected financial/identity hold missing", blocked, result)
		}
	}
	for _, err := range []error{context.Canceled, context.DeadlineExceeded, errors.New("synthetic database read failure")} {
		blocked, result := resolutionPaymentBlock(err)
		if blocked != "" || !errors.Is(result, err) {
			t.Fatal("unknown evidence read became a normal hold", blocked, result)
		}
	}
	if blocked, err := resolutionPaymentBlock(nil); blocked != "" || err != nil {
		t.Fatal("valid payment evidence blocked", blocked, err)
	}
}

func TestManualResolutionRequiresAffirmativeNoDelivery(t *testing.T) {
	for _, tt := range []struct {
		name, state, issue, attempt, disposition, delivered, secret string
		claimed, allowed                                            bool
	}{
		{name: "unclaimed", state: "checking", attempt: "prepared", allowed: true},
		{name: "unclaimed invalid input", state: "held", issue: "binding_invalid", attempt: "prepared", allowed: true},
		{name: "preflight", state: "retryable", attempt: "preflight_failed", allowed: true},
		{name: "funding", state: "retryable", attempt: "rejected", disposition: "retry_balance", claimed: true, allowed: true},
		{name: "region", state: "failed", attempt: "rejected", disposition: "terminal", claimed: true, allowed: true},
		{name: "uncertain", state: "unresolved", attempt: "unresolved", claimed: true},
		{name: "pending", state: "pending", attempt: "pending", claimed: true},
		{name: "partial", state: "failed", attempt: "failed", disposition: "terminal", delivered: "0.5", claimed: true},
		{name: "codes", state: "failed", attempt: "failed", disposition: "terminal", secret: "codes", claimed: true},
		{name: "unverified failed", state: "failed", attempt: "failed", disposition: "unknown", claimed: true},
		{name: "identity mismatch", state: "failed", issue: "identity_mismatch", attempt: "failed", disposition: "terminal", claimed: true},
	} {
		t.Run(tt.name, func(t *testing.T) {
			row := &ent.SupplierPurchase{ConnectionID: string(suppliers.NexusProduction), State: tt.state, Issue: tt.issue, PostClaimed: tt.claimed, Delivered: tt.delivered, DeliverySecretID: tt.secret}
			entry := &ent.SupplierAttempt{State: tt.attempt, Disposition: tt.disposition}
			if manualSafe(row, entry) != tt.allowed {
				t.Fatal("unsafe manual delivery decision")
			}
		})
	}
	row := &ent.SupplierPurchase{ConnectionID: string(suppliers.FazerProduction), State: "failed", PostClaimed: true}
	if manualSafe(row, &ent.SupplierAttempt{State: "failed", Disposition: "terminal"}) {
		t.Fatal("unqualified native refusal allowed manual replacement")
	}
}
