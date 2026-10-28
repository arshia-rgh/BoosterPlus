//go:build integration

package integration

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"reflect"
	"slices"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discountmanager"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func newRoutingPublicFixture(t *testing.T) *routingQuoteFixture {
	t.Helper()
	f := newRoutingQuoteFixture(t)
	f.public.Variants[0].Region = f.definition.Identity.Region
	f.persistDefinition(t)
	return f
}

func TestSupplierRoutingPublicReleaseAuthorityAndPrivacy(t *testing.T) {
	f := newRoutingPublicFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	before := routingQuoteEffectCounts(t, client)
	for _, mode := range []string{"manual", "legacy", "shared"} {
		if _, err := client.ShopProduct.UpdateOneID(f.purchase.ShopProductID).SetSourcingMode(mode).Save(ctx); err != nil {
			t.Fatal(err)
		}
		page, err := f.store.Browse(ctx, shop.BrowseInput{Slug: f.base.game.Slug, Region: f.definition.Identity.Region, Method: "id"})
		if err != nil || len(page.Items) != 1 {
			t.Fatal("shared page lost immutable release", mode, err)
		}
		detail, err := f.store.Published(ctx, f.base.game.Slug, f.purchase.ShopProductID)
		if err != nil || !detail.SupplierAvailable || !reflect.DeepEqual(detail, page.Items[0]) {
			t.Fatal("detail/page diverged or disabled Fazer suppressed Nexus", err)
		}
		if len(detail.Available) != 0 {
			t.Fatal("shared product reused stale manual capacity")
		}
		raw, err := json.Marshal(detail)
		if err != nil {
			t.Fatal(err)
		}
		for _, private := range []string{"nexus", "fazer", "merchant_id", "native_player", "synthetic-product", "maximum_cost", "markup", f.definition.Candidates[0].LinkID} {
			if strings.Contains(string(raw), private) {
				t.Fatal("customer projection exposed internal sourcing")
			}
		}
	}
	filters, err := f.store.PublicFilters(ctx, f.base.game.Slug)
	if err != nil || !slices.Contains(filters.Regions, f.definition.Identity.Region) || !slices.Contains(filters.Categories, f.public.Category) {
		t.Fatal("shared published facets missing", filters, err)
	}
	if f.reader.reads.Load() != 0 {
		t.Fatal("public browse made a supplier request")
	}
	f.assertNoPurchaseEffects(t, before)
}

func TestSupplierRoutingPublicCurrentPauseAndMerchantVisibility(t *testing.T) {
	f := newRoutingPublicFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	if _, err := client.SupplierConnection.UpdateOneID(string(suppliers.NexusProduction)).SetPurchasesEnabled(false).Save(ctx); err != nil {
		t.Fatal(err)
	}
	product, err := f.store.Published(ctx, f.base.game.Slug, f.purchase.ShopProductID)
	if err != nil || product.SupplierAvailable {
		t.Fatal("paused purchase authority remains advertised", err)
	}
	page, err := f.store.Browse(ctx, shop.BrowseInput{Slug: f.base.game.Slug})
	if err != nil || len(page.Items) != 1 || page.Items[0].SupplierAvailable {
		t.Fatal("paused shared product should stay visible and unavailable", err)
	}
	if _, err = client.SupplierConnection.UpdateOneID(string(suppliers.NexusProduction)).SetPurchasesEnabled(true).SetMerchantID("999").Save(ctx); err != nil {
		t.Fatal(err)
	}
	product, err = f.store.Published(ctx, f.base.game.Slug, f.purchase.ShopProductID)
	if err != nil || product.SupplierAvailable {
		t.Fatal("wrong saved merchant enabled shared purchase", err)
	}
	unconfigured := shopStore(f.base)
	if _, err = unconfigured.Published(ctx, f.base.game.Slug, f.purchase.ShopProductID); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("unconfigured publication visible", err)
	}
	page, err = unconfigured.Browse(ctx, shop.BrowseInput{Slug: f.base.game.Slug})
	if err != nil || len(page.Items) != 0 {
		t.Fatal("unconfigured binding displaced public pagination", err)
	}
	filters, err := unconfigured.PublicFilters(ctx, f.base.game.Slug)
	if err != nil || len(filters.Regions) != 0 || len(filters.Categories) != 0 {
		t.Fatal("unconfigured binding leaked facets", filters, err)
	}
}

func TestSupplierRoutingPublicRejectsDualBindingAndForeignOwner(t *testing.T) {
	f := newRoutingPublicFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	binding := f.definition.Candidates[0].Mapping.Binding
	if _, err := client.SupplierBinding.Create().SetID(f.quote.ReleaseID).SetReleaseID(f.quote.ReleaseID).SetShopProductID(f.purchase.ShopProductID).SetData(&binding).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := f.store.Published(ctx, f.base.game.Slug, f.purchase.ShopProductID); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("ambiguous release authority accepted", err)
	}
	page, err := f.store.Browse(ctx, shop.BrowseInput{Slug: f.base.game.Slug})
	if err != nil || len(page.Items) != 0 {
		t.Fatal("dual binding included in public page", err)
	}
	filters, err := f.store.PublicFilters(ctx, f.base.game.Slug)
	if err != nil || len(filters.Regions) != 0 || len(filters.Categories) != 0 {
		t.Fatal("dual binding leaked public facets", filters, err)
	}
	floor, err := discounts.SupplierFloor(ctx, client, f.quote.ReleaseID)
	if err != nil || !floor.Supplier || !floor.Unreadable {
		t.Fatal("conflicting bindings produced a discount floor", floor, err)
	}
	if err = client.SupplierBinding.DeleteOneID(f.quote.ReleaseID).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	// Synthetic corruption proves ownership cannot be inferred merely from a
	// matching binding row ID. No runtime publication operation does this.
	if _, err = client.ExecContext(ctx, "UPDATE supplier_routing_bindings SET shop_product_id=? WHERE id=?", uuid.NewString(), f.quote.ReleaseID); err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.Published(ctx, f.base.game.Slug, f.purchase.ShopProductID); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("foreign binding owner accepted", err)
	}
	page, err = f.store.Browse(ctx, shop.BrowseInput{Slug: f.base.game.Slug})
	if err != nil || len(page.Items) != 0 {
		t.Fatal("foreign binding included in public page", err)
	}
}

func TestSupplierRoutingPublicBatchKeepsBoundedReads(t *testing.T) {
	f := newRoutingPublicFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	release, err := client.ShopProductRelease.Get(ctx, f.quote.ReleaseID)
	if err != nil {
		t.Fatal(err)
	}
	for i := range 36 {
		id, releaseID := uuid.NewString(), uuid.NewString()
		if _, err = client.ShopProduct.Create().SetID(id).SetGameID(f.base.game.ID).SetGameName("Synthetic").SetSlug(fmt.Sprintf("routing-batch-%d", i)).SetDraft(release.Data).SetTitle("Synthetic shared batch").SetState("published").SetCurrentRelease(releaseID).SetSourcingMode("manual").Save(ctx); err != nil {
			t.Fatal(err)
		}
		if _, err = client.ShopProductRelease.Create().SetID(releaseID).SetProductID(id).SetVersion(1).SetData(release.Data).Save(ctx); err != nil {
			t.Fatal(err)
		}
		if _, err = client.SupplierRoutingBinding.Create().SetID(releaseID).SetReleaseID(releaseID).SetShopProductID(id).SetData(&f.definition).Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	reads := 0
	client.Intercept(ent.InterceptFunc(func(next ent.Querier) ent.Querier {
		return ent.QuerierFunc(func(ctx context.Context, query ent.Query) (ent.Value, error) {
			reads++
			return next.Query(ctx, query)
		})
	}))
	page, err := f.store.Browse(ctx, shop.BrowseInput{Slug: f.base.game.Slug})
	if err != nil || len(page.Items) != 37 {
		t.Fatal("shared batch incomplete", err)
	}
	if reads > 20 {
		t.Fatal("per-product shared reads returned", reads)
	}
	for _, product := range page.Items {
		if !product.SupplierAvailable || len(product.Available) != 0 {
			t.Fatal("shared batch lost source availability")
		}
	}
	t.Logf("37 shared products: %d Ent reads", reads)
}

func TestSupplierRoutingPublicCandidateCorrelationAndMissingBinding(t *testing.T) {
	f := newRoutingPublicFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	// Deliberately malformed private fixture: each configured merchant appears
	// only on the other connection. Separate JSON wildcard comparisons would
	// incorrectly combine two candidates and leak their released facets.
	value := f.definition
	value.Candidates = append([]suppliers.RoutingCandidate(nil), f.definition.Candidates...)
	value.Candidates[0].Mapping.Binding.MerchantID = f.definition.Candidates[1].Mapping.Binding.MerchantID
	value.Candidates[1].Mapping.Binding.MerchantID = f.definition.Candidates[0].Mapping.Binding.MerchantID
	if _, err := client.SupplierRoutingBinding.UpdateOneID(f.quote.ReleaseID).SetData(&value).Save(ctx); err != nil {
		t.Fatal(err)
	}
	assertHidden := func() {
		t.Helper()
		page, err := f.store.Browse(ctx, shop.BrowseInput{Slug: f.base.game.Slug})
		if err != nil || len(page.Items) != 0 {
			t.Fatal("invalid release displaced public pagination", err)
		}
		facets, err := f.store.PublicFilters(ctx, f.base.game.Slug)
		if err != nil || len(facets.Regions) != 0 || len(facets.Categories) != 0 {
			t.Fatal("invalid release leaked public facets", facets, err)
		}
	}
	assertHidden()
	if err := client.SupplierRoutingBinding.DeleteOneID(f.quote.ReleaseID).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	assertHidden()
	if _, err := f.store.Published(ctx, f.base.game.Slug, f.purchase.ShopProductID); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("missing supplier authority interpreted as manual", err)
	}
}

func TestSupplierRoutingPublicDiscountFloorAndDetailParity(t *testing.T) {
	f := newRoutingPublicFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	if _, err := client.User.UpdateOneID(f.base.admin.User.ID).SetRole(identity.RoleOwner).Save(ctx); err != nil {
		t.Fatal(err)
	}
	f.base.admin = f.base.auth.principalFromSession(t, f.base.admin)
	rule := discountRule(f.base, "Shared display floor", 90, discounts.ScopeCategory, func(d *discounts.Definition) { d.Category = discounts.CategoryShop })
	preview, err := discountStore(f.base).Preview(ctx, f.base.admin, discountmanager.PreviewInput{Definition: rule})
	if err != nil || len(preview.Items) != 1 || preview.Items[0].WithMinor != "300" || preview.Items[0].FloorMinor != "300" || preview.Items[0].FloorReason != discounts.FloorSupplierCost {
		t.Fatal("staff preview does not use the shared exact floor", preview.Items, err)
	}
	startDiscount(t, f.base, f.base.admin, rule)
	before := routingQuoteEffectCounts(t, client)
	page, err := f.store.Browse(ctx, shop.BrowseInput{Slug: f.base.game.Slug})
	if err != nil || len(page.Items) != 1 {
		t.Fatal("shared discounted card missing", err)
	}
	detail, err := f.store.Published(ctx, f.base.game.Slug, f.purchase.ShopProductID)
	if err != nil || !reflect.DeepEqual(detail, page.Items[0]) || detail.From == nil || detail.From.AmountMinor != "300" || detail.From.OriginalMinor != "1234" || detail.From.Discount == nil {
		t.Fatal("shared cost floor/detail parity lost", detail.From, err)
	}
	// All promotion/staff consumers share the identical common-quantity floor.
	floor, err := discounts.SupplierFloor(ctx, client, f.quote.ReleaseID)
	if err != nil || !floor.Supplier || floor.Unreadable || floor.Minor != 300 {
		t.Fatal("common promotion floor diverges from shared shop floor", floor, err)
	}
	line, allowed := floor.Bound(discounts.Line{Target: discounts.ShopTarget(f.purchase.ShopProductID), GameID: f.base.game.ID, Original: 1234})
	set, err := discounts.Load(ctx, client, f.base.now())
	if err != nil || !allowed {
		t.Fatal("shared common floor unavailable", err)
	}
	if view := discounts.View("USD", 1234, set.Best(line, "")); !reflect.DeepEqual(view, *detail.From) {
		t.Fatal("common promotion price differs from public shop", view, detail.From)
	}
	f.assertNoPurchaseEffects(t, before)
}
