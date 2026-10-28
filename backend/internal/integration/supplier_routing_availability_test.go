//go:build integration

package integration

import (
	"fmt"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestSupplierRoutingStaffAvailabilityMatchesCurrentAuthority(t *testing.T) {
	f := newRoutingPublicFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	assert := func(available bool) {
		t.Helper()
		for _, filter := range []string{"available", "unavailable"} {
			page, err := f.store.List(ctx, f.base.admin, shop.Filters{GameID: f.base.game.ID, Availability: filter})
			if err != nil {
				t.Fatal(err)
			}
			found := false
			for _, item := range page.Items {
				if item.ID == f.purchase.ShopProductID {
					found = true
				}
			}
			if found != (available == (filter == "available")) {
				t.Fatal("shared availability filter disagrees with authority", filter, available, page)
			}
		}
	}
	assert(true)
	if _, err := client.SupplierConnection.UpdateOneID(string(suppliers.NexusProduction)).SetPurchasesEnabled(false).Save(ctx); err != nil {
		t.Fatal(err)
	}
	assert(false) // Read-only Fazer cannot replace the paused purchasing source.
	if _, err := client.SupplierConnection.UpdateOneID(string(suppliers.NexusProduction)).SetPurchasesEnabled(true).SetMerchantID("999").Save(ctx); err != nil {
		t.Fatal(err)
	}
	assert(false)
	if _, err := client.SupplierConnection.UpdateOneID(string(suppliers.NexusProduction)).SetMerchantID(f.definition.Candidates[0].Mapping.Binding.MerchantID).Save(ctx); err != nil {
		t.Fatal(err)
	}
	assert(true)
	if _, err := client.ShopProduct.UpdateOneID(f.purchase.ShopProductID).SetState("paused").Save(ctx); err != nil {
		t.Fatal(err)
	}
	assert(false)
	if _, err := client.ShopProduct.UpdateOneID(f.purchase.ShopProductID).SetState("published").Save(ctx); err != nil {
		t.Fatal(err)
	}
	assert(true)
	if f.reader.reads.Load() != 0 || f.fazerReads.Load() != 0 {
		t.Fatal("staff list issued supplier request")
	}
}

func TestSupplierRoutingStaffAvailabilityRejectsStaleAndHeldEvidence(t *testing.T) {
	f := newRoutingPriceFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	f.definition.OverrideMinor = ""
	f.public.Variants[0].UnitAmountMinor = "230"
	f.persistDefinition(t)
	f.setRoutingCost("3")
	f.priceRun(t)
	page, err := f.store.List(ctx, f.base.admin, shop.Filters{GameID: f.base.game.ID, Availability: "available"})
	if err != nil || len(page.Items) != 1 {
		t.Fatal("fresh shared publication not selectable", err, page)
	}
	row, binding := f.currentRouting(t)
	review, err := client.SupplierPriceReview.Get(ctx, row.ID)
	if err != nil || review.Automation == nil || binding.Data.Pricing == nil {
		t.Fatal("missing current evidence", err)
	}
	review.Automation.Hold = "requirements_changed"
	if _, err = client.SupplierPriceReview.UpdateOne(review).SetAutomation(review.Automation).Save(ctx); err != nil {
		t.Fatal(err)
	}
	page, err = f.store.List(ctx, f.base.admin, shop.Filters{GameID: f.base.game.ID, Availability: "available"})
	if err != nil || len(page.Items) != 0 {
		t.Fatal("held shared publication selectable", err, page)
	}
	review.Automation.Hold = ""
	if _, err = client.SupplierPriceReview.UpdateOne(review).SetAutomation(review.Automation).Save(ctx); err != nil {
		t.Fatal(err)
	}
	// Age only synthetic observation evidence; keep the staff session current.
	binding.Data.Pricing.ObservedAt = binding.Data.Pricing.ObservedAt.Add(-2 * time.Hour)
	for i := range binding.Data.Pricing.Observations {
		value := &binding.Data.Pricing.Observations[i]
		value.ObservedAt = value.ObservedAt.Add(-2 * time.Hour)
		value.ExpiresAt = value.ExpiresAt.Add(-2 * time.Hour)
	}
	if _, err = client.SupplierRoutingBinding.UpdateOne(binding).SetData(binding.Data).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = client.SupplierPriceReview.UpdateOne(review).SetCheckedAt(f.base.now().Add(-2 * time.Hour)).Save(ctx); err != nil {
		t.Fatal(err)
	}
	page, err = f.store.List(ctx, f.base.admin, shop.Filters{GameID: f.base.game.ID, Availability: "available"})
	if err != nil || len(page.Items) != 0 {
		t.Fatal("stale shared publication selectable", err, page)
	}
}

func TestSupplierRoutingStaffAvailabilityFiltersBeforePagination(t *testing.T) {
	f := newRoutingPublicFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	release, err := client.ShopProductRelease.Get(ctx, f.quote.ReleaseID)
	if err != nil {
		t.Fatal(err)
	}
	for i := range 52 {
		id, releaseID := uuid.NewString(), uuid.NewString()
		if _, err = client.ShopProduct.Create().SetID(id).SetGameID(f.base.game.ID).SetGameName("Synthetic").SetSlug(fmt.Sprintf("availability-page-%d", i)).SetDraft(release.Data).SetTitle("Synthetic available shared product").SetState("published").SetCurrentRelease(releaseID).SetSourcingMode("shared").Save(ctx); err != nil {
			t.Fatal(err)
		}
		if _, err = client.ShopProductRelease.Create().SetID(releaseID).SetProductID(id).SetVersion(1).SetData(release.Data).Save(ctx); err != nil {
			t.Fatal(err)
		}
		if _, err = client.SupplierRoutingBinding.Create().SetID(releaseID).SetReleaseID(releaseID).SetShopProductID(id).SetData(&f.definition).Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	first, err := f.store.List(ctx, f.base.admin, shop.Filters{GameID: f.base.game.ID, Availability: "available"})
	if err != nil || len(first.Items) != 50 || first.Next == "" {
		t.Fatal("first filtered page incomplete", err, len(first.Items))
	}
	second, err := f.store.List(ctx, f.base.admin, shop.Filters{GameID: f.base.game.ID, Availability: "available", After: first.Next})
	if err != nil || len(second.Items) != 3 || second.Next != "" {
		t.Fatal("next filtered page incomplete", err, len(second.Items))
	}
	seen := map[string]bool{}
	for _, page := range []shop.Products{first, second} {
		for _, item := range page.Items {
			if seen[item.ID] {
				t.Fatal("duplicate filtered result")
			}
			seen[item.ID] = true
		}
	}
}
