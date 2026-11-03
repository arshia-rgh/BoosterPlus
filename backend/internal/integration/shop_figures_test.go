//go:build integration

package integration

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopstock"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
)

// Derive the metric independently from the public filter response; the raw
// filters can use case/spacing variants or a separate Global selection.
func comparableFigureRegions(labels []string) []string {
	slices.Sort(labels)
	byKey := map[string]string{}
	for _, label := range labels {
		trimmed := strings.TrimSpace(label)
		key := strings.ToLower(trimmed)
		if key != "" && key != "global" {
			if _, seen := byKey[key]; !seen {
				byKey[key] = trimmed
			}
		}
	}
	unique := make([]string, 0, len(byKey))
	for _, label := range byKey {
		unique = append(unique, label)
	}
	slices.Sort(unique)
	return unique
}

// Read in the transaction used by public figures, then compare against the
// independently published browse and facet projections.
func readShopFigures(ctx context.Context, t *testing.T, f *orderFixture, store *shop.Store) (int, []string) {
	t.Helper()
	tx, err := f.auth.client.Tx(ctx)
	if err != nil {
		t.Fatal(err)
	}
	total, regions, err := store.CatalogFigures(ctx, tx, []string{f.game.ID})
	if rollbackErr := tx.Rollback(); rollbackErr != nil {
		t.Fatal(rollbackErr)
	}
	if err != nil {
		t.Fatal(err)
	}
	return total, regions
}

func TestShopFiguresCurrentReleaseVisibility(t *testing.T) {
	f := newRoutingPublicFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	check := func(store *shop.Store, want int) {
		t.Helper()
		count, regions := readShopFigures(ctx, t, f.base, store)
		browse, err := store.Browse(ctx, shop.BrowseInput{Slug: f.base.game.Slug})
		if err != nil {
			t.Fatal(err)
		}
		facets, err := store.PublicFilters(ctx, f.base.game.Slug)
		if err != nil {
			t.Fatal(err)
		}
		slices.Sort(regions)
		facets.Regions = comparableFigureRegions(facets.Regions)
		if count != want || count != len(browse.Items) || !slices.Equal(regions, facets.Regions) {
			t.Fatalf("figures (%d,%v) != browse (%d,%v), expected %d", count, regions, len(browse.Items), facets.Regions, want)
		}
	}
	check(f.store, 1)
	check(shopStore(f.base), 0)
	// A manual product can have multiple enabled variants with distinct
	// regions; each region counts but the product is counted once.
	manual := shopDefinition()
	v := manual.Variants[0]
	v.Key = "second"
	v.Region = "Separate public region"
	manual.Variants = append(manual.Variants, v)
	v.Key = "duplicate"
	v.Region = "  separate PUBLIC region "
	manual.Variants = append(manual.Variants, v)
	v.Key = "global"
	v.Region = " Global "
	manual.Variants = append(manual.Variants, v)
	product, err := f.store.Create(ctx, f.base.admin, f.base.game.ID, manual)
	if err != nil {
		t.Fatal(err)
	}
	product, err = f.store.Change(ctx, f.base.admin, product.ID, product.Version, "publish")
	if err != nil {
		t.Fatal(err)
	}
	before := routingQuoteEffectCounts(t, client)
	check(f.store, 2)
	// No current stock remains for this listing. Its release stays visible,
	// but neither a disabled stock nor an old release may supply a region.
	_, err = client.ShopStock.Update().Where(shopstock.ProductIDEQ(product.ID), shopstock.VariantKeyEQ("second")).SetReleaseID(uuid.NewString()).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	_, err = client.ShopStock.Update().Where(shopstock.ProductIDEQ(product.ID), shopstock.VariantKeyIn("fixture", "duplicate", "global")).SetEnabled(false).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	check(f.store, 2)
	// Dual bindings, foreign ownership, uncorrelated merchant identity and
	// a missing binding all fail closed. The manual item remains visible.
	binding := f.definition.Candidates[0].Mapping.Binding
	_, err = client.SupplierBinding.Create().SetID(f.quote.ReleaseID).SetReleaseID(f.quote.ReleaseID).SetShopProductID(f.purchase.ShopProductID).SetData(&binding).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	check(f.store, 1)
	if err = client.SupplierBinding.DeleteOneID(f.quote.ReleaseID).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	_, err = client.ExecContext(ctx, "UPDATE supplier_routing_bindings SET shop_product_id=? WHERE id=?", uuid.NewString(), f.quote.ReleaseID)
	if err != nil {
		t.Fatal(err)
	}
	check(f.store, 1)
	_, err = client.ExecContext(ctx, "UPDATE supplier_routing_bindings SET shop_product_id=? WHERE id=?", f.purchase.ShopProductID, f.quote.ReleaseID)
	if err != nil {
		t.Fatal(err)
	}
	f.definition.Candidates[0].Mapping.Binding.MerchantID, f.definition.Candidates[1].Mapping.Binding.MerchantID = f.definition.Candidates[1].Mapping.Binding.MerchantID, f.definition.Candidates[0].Mapping.Binding.MerchantID
	_, err = client.SupplierRoutingBinding.UpdateOneID(f.quote.ReleaseID).SetData(&f.definition).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	check(f.store, 1)
	if err = client.SupplierRoutingBinding.DeleteOneID(f.quote.ReleaseID).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	check(f.store, 1)
	if f.reader.reads.Load() != 0 {
		t.Fatal("figures consulted a supplier")
	}
	f.assertNoPurchaseEffects(t, before)
}

func TestShopFiguresLegacyBrowseParity(t *testing.T) {
	f := nexusCheckoutFixture(t, false)
	ctx, base := t.Context(), f.payment.base
	check := func(store *shop.Store) {
		t.Helper()
		total, regions := readShopFigures(ctx, t, base, store)
		page, err := store.Browse(ctx, shop.BrowseInput{Slug: base.game.Slug})
		if err != nil {
			t.Fatal(err)
		}
		facets, err := store.PublicFilters(ctx, base.game.Slug)
		if err != nil {
			t.Fatal(err)
		}
		slices.Sort(regions)
		facets.Regions = comparableFigureRegions(facets.Regions)
		if total != len(page.Items) || !slices.Equal(regions, facets.Regions) {
			t.Fatal("legacy figures differed from browse", total, regions, len(page.Items), facets.Regions)
		}
	}
	check(f.shop)
	check(shopStore(base))
}

func TestShopFiguresHistoricalBindingCost(t *testing.T) {
	f := newRoutingPublicFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	source, err := client.ShopProductRelease.Get(ctx, f.quote.ReleaseID)
	if err != nil {
		t.Fatal(err)
	}
	ids := []string{f.purchase.ShopProductID}
	var products []*ent.ShopProductCreate
	var releases []*ent.ShopProductReleaseCreate
	var bindings []*ent.SupplierRoutingBindingCreate
	for i := range 138 {
		id, r := uuid.NewString(), uuid.NewString()
		ids = append(ids, id)
		products = append(products, client.ShopProduct.Create().SetID(id).SetGameID(f.base.game.ID).SetGameName("Fixture").SetSlug(fmt.Sprintf("figures-current-%d", i)).SetDraft(source.Data).SetTitle("Published fixture").SetState("published").SetCurrentRelease(r))
		releases = append(releases, client.ShopProductRelease.Create().SetID(r).SetProductID(id).SetVersion(1).SetData(source.Data))
		bindings = append(bindings, client.SupplierRoutingBinding.Create().SetID(r).SetShopProductID(id).SetReleaseID(r).SetData(&f.definition))
	}
	if _, err = client.ShopProduct.CreateBulk(products...).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = client.ShopProductRelease.CreateBulk(releases...).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = client.SupplierRoutingBinding.CreateBulk(bindings...).Save(ctx); err != nil {
		t.Fatal(err)
	}
	// Retain 8,000 non-current release/binding records, roughly today's
	// published-history size. No old release may add to either figure.
	for offset := 0; offset < 8000; offset += 100 {
		releases = nil
		bindings = nil
		var legacy []*ent.SupplierBindingCreate
		for i := offset; i < offset+100; i++ {
			id, r := ids[i%len(ids)], uuid.NewString()
			releases = append(releases, client.ShopProductRelease.Create().SetID(r).SetProductID(id).SetVersion(100+i/len(ids)).SetData(source.Data))
			if i < 2000 {
				legacy = append(legacy, client.SupplierBinding.Create().SetID(r).SetShopProductID(id).SetReleaseID(r).SetData(&f.definition.Candidates[0].Mapping.Binding))
			} else {
				bindings = append(bindings, client.SupplierRoutingBinding.Create().SetID(r).SetShopProductID(id).SetReleaseID(r).SetData(&f.definition))
			}
		}
		if _, err = client.ShopProductRelease.CreateBulk(releases...).Save(ctx); err != nil {
			t.Fatal(err)
		}
		if len(legacy) > 0 {
			if _, err = client.SupplierBinding.CreateBulk(legacy...).Save(ctx); err != nil {
				t.Fatal(err)
			}
		}
		if len(bindings) > 0 {
			if _, err = client.SupplierRoutingBinding.CreateBulk(bindings...).Save(ctx); err != nil {
				t.Fatal(err)
			}
		}
	}
	readShopFigures(ctx, t, f.base, f.store) // Unmeasured warm-up after fixture writes.
	var times []time.Duration
	for range 5 {
		start := time.Now()
		total, regions := readShopFigures(ctx, t, f.base, f.store)
		times = append(times, time.Since(start))
		if total != 139 || !slices.Equal(regions, []string{f.definition.Identity.Region}) {
			t.Fatal(total, regions)
		}
	}
	slices.Sort(times)
	t.Logf("STATS221_TIMING current=139 historical=8000 warmup=1 samples=5 min_us=%d median_us=%d max_us=%d", times[0].Microseconds(), times[2].Microseconds(), times[4].Microseconds())
}
