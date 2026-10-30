//go:build integration

package integration

import (
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// One public product can link a restricted and an unrestricted offer. The
// customer accepted only the shared terms, so the cheaper restricted offer is
// never selected by guesswork; if nothing proven eligible is available, the
// paid order is held for staff and nothing is purchased.
func TestSupplierRoutingRestrictedOfferIsNeverGuessedEligible(t *testing.T) {
	t.Run("unrestricted offer selected", func(t *testing.T) {
		f, native := nativeFazerSetupKind(t, fazercards.TopUp, "excluded-countries:BR,ID")
		ctx, client := t.Context(), f.base.auth.client
		if f.snapshot.Identity.Conditions[0] != "Synthetic ordinary purchase" || len(f.snapshot.Identity.Conditions) != 1 {
			t.Fatal("public terms gained an offer-specific restriction")
		}
		plan := prepareRoutingPlan(t, f)
		fundRoutingPlan(t, f)
		if err := f.worker.RoutePaid(ctx, plan.ID); err != nil {
			t.Fatal(err)
		}
		selected, err := client.SupplierRoutingPlan.Get(ctx, plan.ID)
		if err != nil || selected.SelectedPurchaseID == nil || selected.Selection == nil {
			t.Fatal("eligible offer was not selected", err)
		}
		purchase, err := client.SupplierPurchase.Get(ctx, *selected.SelectedPurchaseID)
		if err != nil || purchase.ConnectionID != string(suppliers.NexusProduction) {
			t.Fatal("restricted cheaper offer was selected", err)
		}
		for _, observed := range selected.Selection.Compared {
			if observed.CandidateID == f.definition.Candidates[1].LinkID && observed.State != suppliers.ObservationPaused {
				t.Fatal("restricted offer was treated as eligible", observed.State)
			}
		}
		if native.posts != 0 || native.details != 0 {
			t.Fatal("restricted supplier contacted for purchase")
		}
	})
	t.Run("only restricted offer available", func(t *testing.T) {
		f, native := nativeFazerSetupKind(t, fazercards.TopUp, "excluded-countries:BR,ID")
		ctx, client := t.Context(), f.base.auth.client
		f.provider.quoteErr = suppliers.ErrUnavailable
		plan := prepareRoutingPlan(t, f)
		fundRoutingPlan(t, f)
		if err := f.worker.RoutePaid(ctx, plan.ID); err != nil {
			t.Fatal(err)
		}
		held, err := client.SupplierRoutingPlan.Get(ctx, plan.ID)
		if err != nil || held.State != "held" || held.Issue != "eligibility_review" || held.SelectedPurchaseID != nil {
			t.Fatal("unproven eligibility was not held for staff", err)
		}
		if count, countErr := client.SupplierPurchase.Query().Count(ctx); countErr != nil || count != 0 || native.posts != 0 {
			t.Fatal("unproven eligibility created a purchase", countErr)
		}
		view, err := f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, plan.OrderID, 0)
		if err != nil || view.Attention.Classification != "eligibility_review" || !view.Attention.Needed || view.Attention.CreateClaimed || !view.Resolution.CanClaimManual {
			t.Fatal("eligibility hold was not an actionable staff exception", err, view.Attention)
		}
	})
}
