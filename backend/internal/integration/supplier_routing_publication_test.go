//go:build integration

package integration

import (
	"errors"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// This fixture enrolls, adopts and reviews exact synthetic sources through the
// normal staff operations. No supplier or payment network is involved.
func reviewedRoutingPublication(t *testing.T) checkoutFixture {
	t.Helper()
	f := nexusCheckoutFixtureConnection(t, false, nil, nil, suppliers.NexusProduction)
	input := routingAdoptInput(t, f)
	input.Pricing = &shop.RoutingPricing{MarkupBPS: 1500}
	// One product sells one supplier offer; a second equivalent offer is refused.
	both := input
	both.Sources = append(append([]shop.RoutingSourceReview{}, input.Sources...), routingFazerSource(t, f.payment.base))
	if _, err := f.shop.SaveRoutingDraft(t.Context(), f.payment.base.admin, f.product.ID, both); !oneSupplierOfferRefused(err) {
		t.Fatal("second supplier offer accepted", err)
	}
	_, request := saveRoutingAdoption(t, f, input)
	adopted, err := f.shop.AdoptRoutingDraft(t.Context(), f.payment.base.admin, f.product.ID, request)
	if err != nil {
		t.Fatal(err)
	}
	adopted.Definition.Reviewed = true
	f.product, err = f.shop.Save(t.Context(), f.payment.base.admin, adopted.ID, adopted.Version, adopted.Definition)
	if err != nil {
		t.Fatal(err)
	}
	return f
}

func TestSupplierRoutingPublicationFreshEligibleEvidenceAndImmutableHistory(t *testing.T) {
	f := reviewedRoutingPublication(t)
	ctx, base := t.Context(), f.payment.base
	client := base.auth.client
	before, err := client.ShopProduct.Get(ctx, f.product.ID)
	if err != nil {
		t.Fatal(err)
	}
	old, err := client.ShopProductRelease.Get(ctx, before.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	private, err := client.SupplierRoutingBinding.Get(ctx, f.product.ID)
	if err != nil {
		t.Fatal(err)
	}
	supplierQuote(f, "2.005")
	published, err := f.shop.Change(ctx, base.admin, f.product.ID, f.product.Version, "publish")
	if err != nil {
		t.Fatal(err)
	}
	if published.CurrentRelease == before.CurrentRelease || published.State != "published" {
		t.Fatal("shared publication did not create a release")
	}
	release, err := client.ShopProductRelease.Get(ctx, published.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	binding, err := client.SupplierRoutingBinding.Get(ctx, release.ID)
	if err != nil || binding.Data == nil || binding.ReleaseID == nil || *binding.ReleaseID != release.ID {
		t.Fatal("missing immutable shared publication", err)
	}
	comparison, err := suppliers.PublicationComparison(*binding.Data)
	if err != nil || comparison.HighestCost != "2.005" || len(comparison.Eligible) != 1 || len(comparison.Excluded) != 0 {
		t.Fatal("publication evidence did not use the single fresh source", comparison, err)
	}
	public, err := f.shop.Published(ctx, base.game.Slug, f.product.ID)
	if err != nil || public.Definition.Variants[0].UnitAmountMinor != "231" || !public.SupplierAvailable {
		t.Fatal("public price did not use fresh eligible cost", err)
	}
	if _, err = client.SupplierBinding.Get(ctx, release.ID); !ent.IsNotFound(err) {
		t.Fatal("shared release inherited legacy authority", err)
	}
	oldAfter, err := client.ShopProductRelease.Get(ctx, old.ID)
	if err != nil || routingPrepareJSON(t, oldAfter.Data) != routingPrepareJSON(t, old.Data) {
		t.Fatal("publication rewrote legacy history", err)
	}
	privateAfter, err := client.SupplierRoutingBinding.Get(ctx, f.product.ID)
	if err != nil || routingPrepareJSON(t, privateAfter.Data) != routingPrepareJSON(t, private.Data) {
		t.Fatal("publication rewrote reviewed private mappings", err)
	}
	row, err := client.ShopProduct.Get(ctx, f.product.ID)
	if err != nil || routingPrepareJSON(t, row.Draft) != routingPrepareJSON(t, before.Draft) {
		t.Fatal("publication changed the saved approval", err)
	}
	if f.provider.calls.Load() != 0 {
		t.Fatal("publication purchased a supplier order")
	}
}

func TestSupplierRoutingPublicationRechecksAuthorityAfterReads(t *testing.T) {
	f := reviewedRoutingPublication(t)
	ctx, base := t.Context(), f.payment.base
	client := base.auth.client
	before, err := client.ShopProductRelease.Query().Count(ctx)
	if err != nil {
		t.Fatal(err)
	}
	now := base.now()
	for _, test := range []struct {
		name, change, restore string
		args, previous        []any
	}{
		{"purchase paused", "UPDATE supplier_connections SET purchases_enabled=FALSE WHERE id=?", "UPDATE supplier_connections SET purchases_enabled=TRUE WHERE id=?", []any{string(suppliers.NexusProduction)}, []any{string(suppliers.NexusProduction)}},
		{"editor changed", "UPDATE shop_products SET version=version+1 WHERE id=?", "UPDATE shop_products SET version=? WHERE id=?", []any{f.product.ID}, []any{f.product.Version, f.product.ID}},
		{"game archived", "UPDATE games SET archived=TRUE WHERE id=?", "UPDATE games SET archived=FALSE WHERE id=?", []any{base.game.ID}, []any{base.game.ID}},
		{"verification expired", "UPDATE auth_sessions SET authenticated_at=?,mfa_verified_at=? WHERE id=?", "UPDATE auth_sessions SET authenticated_at=?,mfa_verified_at=? WHERE id=?", []any{now.Add(-identity.RecentTTL - time.Minute), now.Add(-identity.RecentTTL - time.Minute), base.admin.Session.ID}, []any{now, now, base.admin.Session.ID}},
	} {
		t.Run(test.name, func(t *testing.T) {
			var mutationErr error
			f.provider.beforeQuote = func() { _, mutationErr = client.ExecContext(ctx, test.change, test.args...) }
			_, publishErr := f.shop.Change(ctx, base.admin, f.product.ID, f.product.Version, "publish")
			f.provider.beforeQuote = nil
			if _, err = client.ExecContext(ctx, test.restore, test.previous...); err != nil {
				t.Fatal(err)
			}
			if mutationErr != nil || publishErr == nil {
				t.Fatal("stale authority published after read", mutationErr, publishErr)
			}
			after, countErr := client.ShopProductRelease.Query().Count(ctx)
			if countErr != nil || after != before {
				t.Fatal("failed publication left a release", countErr)
			}
		})
	}
	for _, principal := range []*identity.Principal{nil, base.buyer} {
		reads := 0
		f.provider.beforeQuote = func() { reads++ }
		_, err = f.shop.Change(ctx, principal, f.product.ID, f.product.Version, "publish")
		f.provider.beforeQuote = nil
		if err == nil || reads != 0 {
			t.Fatal("unauthorized caller reached private source reads", err)
		}
	}
	if _, err = f.shop.Change(ctx, base.admin, f.product.ID, f.product.Version-1, "publish"); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("stale publication accepted", err)
	}
	if f.provider.calls.Load() != 0 {
		t.Fatal("publication purchased")
	}
}
