//go:build integration

package integration

import (
	"errors"
	"slices"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/authaudit"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproduct"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierofferlink"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// Owner, 30 October 2026: FazerCards products are published automatically;
// Nexus products are published by staff only and are always separate
// products; every listing has exactly one provider.

func linkedListing(t *testing.T, f *automaticProcessFixture, productID string) *ent.ShopProduct {
	t.Helper()
	ctx, client := t.Context(), f.payment.base.auth.client
	link, err := client.SupplierOfferLink.Query().Where(supplierofferlink.ProductIDEQ(productID)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	row, err := client.ShopProduct.Get(ctx, link.ShopProductID)
	if err != nil {
		t.Fatal(err)
	}
	return row
}

func publishedIn(t *testing.T, f *automaticProcessFixture, ids ...string) int {
	t.Helper()
	n, err := f.payment.base.auth.client.ShopProduct.Query().Where(shopproduct.IDIn(ids...), shopproduct.StateEQ("published")).Count(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	return n
}

func retirementIDs(items []shop.RetirementListing) []string {
	out := make([]string, 0, len(items))
	for _, item := range items {
		out = append(out, item.ID)
	}
	return out
}

// A staff-published Nexus listing and the FazerCards listing of the same
// benefit are separate products: automation publishes the FazerCards one
// beside it, and staff may still pause and resume the Nexus listing.
func TestShopCatalogNexusListingsAreSeparateProducts(t *testing.T) {
	f := automaticProcess(t)
	ctx, base := t.Context(), f.payment.base
	client := base.auth.client
	fazer := fazerMLBBProduct("mobile_legends_global", "78_8_diamonds", "78 + 8 Diamonds", "1", fazerGlobalNote)
	f.importFazer(t, fazer)
	if counts := f.run(t); counts["published"] != 1 || counts["exceptions"] != 0 {
		t.Fatal("FazerCards product not published beside the Nexus listing", counts)
	}
	automatic := linkedListing(t, f, fazer.ID)
	if automatic.ID == f.product.ID || publishedIn(t, f, f.product.ID, automatic.ID) != 2 {
		t.Fatal("provider listings merged")
	}
	paused, err := client.ShopProduct.UpdateOneID(f.product.ID).SetState("paused").AddVersion(1).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.shop.Change(ctx, base.admin, f.product.ID, paused.Version, "resume"); err != nil {
		t.Fatal("staff Nexus listing refused as a duplicate of a FazerCards product", err)
	}
	if publishedIn(t, f, f.product.ID, automatic.ID) != 2 {
		t.Fatal("both providers' listings are not published")
	}
}

// A listing that linked Nexus and FazerCards before the one-provider rule
// becomes FazerCards-only at FazerCards cost plus the default markup.
func TestShopCatalogMixedListingBecomesFazerOnly(t *testing.T) {
	f := automaticProcess(t)
	ctx, base := t.Context(), f.payment.base
	client := base.auth.client
	fazer := fazerMLBBProduct("mobile_legends_indonesia", "78_8_diamonds", "78 + 8 Diamonds", "2.2", fazerIndonesiaNote)
	f.importFazer(t, fazer)
	if counts := f.run(t); counts["published"] != 1 {
		t.Fatal("FazerCards listing not created", counts)
	}
	row := linkedListing(t, f, fazer.ID)
	// Pre-rule state: the release also routes to an equivalent Nexus offer.
	nexus := cloneAutomaticProduct(t, f.provider.quote.Product)
	nexus.ID, nexus.CategoryID, nexus.Offers[0].Cost = "mlbb:diamonds-indonesia:86", "mlbb:diamonds-indonesia", "1"
	mapped, err := suppliers.AutomaticMLBBMapping(suppliers.NexusProduction, base.game.ID, nexus, "default")
	if err != nil {
		t.Fatal(err)
	}
	link, err := client.SupplierOfferLink.Create().SetShopProductID(row.ID).SetConnectionID(string(suppliers.NexusProduction)).SetMerchantID("101").SetProductID(nexus.ID).SetOfferID("default").SetCurrentRevision(uuid.NewString()).SetEnabled(true).SetCreatedBy(base.admin.User.ID).SetUpdatedBy(base.admin.User.ID).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	mixed, err := client.SupplierRoutingBinding.Get(ctx, row.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	mixed.Data.Candidates = append(mixed.Data.Candidates, suppliers.RoutingCandidate{LinkID: link.ID, Revision: 1, Preference: 1, Mapping: suppliers.OfferMapping{Identity: mapped.Identity, Binding: suppliers.ListingBinding{Connection: suppliers.NexusProduction, MerchantID: "101", Product: mapped.Product, OfferID: "default", MarkupBPS: 1500}, Inputs: mapped.Inputs}})
	// Real pre-rule releases carry price evidence for every linked offer.
	if mixed.Data.Pricing == nil || len(mixed.Data.Pricing.Observations) != 1 {
		t.Fatal("automatic release has no price evidence")
	}
	nexusSeen := mixed.Data.Pricing.Observations[0]
	nexusSeen.CandidateID, nexusSeen.Revision, nexusSeen.Preference, nexusSeen.TotalCost = link.ID, 1, 1, "1"
	mixed.Data.Pricing.Observations = append(mixed.Data.Pricing.Observations, nexusSeen)
	if _, err = client.SupplierRoutingBinding.UpdateOne(mixed).SetData(mixed.Data).Save(ctx); err != nil {
		t.Fatal(err)
	}
	report, err := f.shop.RetireProviderListings(ctx, suppliers.NexusProduction, base.game.Slug, "dedup212-test", false, nil)
	if err != nil || !slices.Contains(retirementIDs(report.Mixed), row.ID) || slices.Contains(retirementIDs(report.Retire), row.ID) {
		t.Fatal("mixed listing not reported as kept", err)
	}
	if counts := f.run(t); counts["updated"] != 1 {
		t.Fatal("mixed listing not converted", counts)
	}
	current, err := client.ShopProduct.Get(ctx, row.ID)
	if err != nil || current.State != "published" || current.CurrentRelease == row.CurrentRelease {
		t.Fatal("mixed listing not republished", err)
	}
	binding, err := client.SupplierRoutingBinding.Get(ctx, current.CurrentRelease)
	if err != nil || len(binding.Data.Candidates) != 1 || binding.Data.Candidates[0].Mapping.Binding.Connection != suppliers.FazerProduction || binding.Data.MarkupBPS != 1500 {
		t.Fatal("listing still has more than one provider", err)
	}
	public, err := f.shop.Published(ctx, base.game.Slug, row.ID)
	if err != nil || public.Definition.Variants[0].UnitAmountMinor != "253" {
		t.Fatal("price is not FazerCards cost plus 15%", err)
	}
	if old, readErr := client.SupplierRoutingBinding.Get(ctx, row.CurrentRelease); readErr != nil || len(old.Data.Candidates) != 2 {
		t.Fatal("historical release evidence changed", readErr)
	}
}

// Retiring Nexus archives listings that sell only Nexus, exactly like a staff
// archive, deferring any listing with an open checkout.
func TestShopCatalogRetiresNexusListings(t *testing.T) {
	f := automaticProcess(t)
	ctx, base := t.Context(), f.payment.base
	client := base.auth.client
	fazer := fazerMLBBProduct("mobile_legends_global", "78_8_diamonds", "78 + 8 Diamonds", "1", fazerGlobalNote)
	f.importFazer(t, fazer)
	if counts := f.run(t); counts["published"] != 1 {
		t.Fatal("FazerCards listing not created", counts)
	}
	automatic := linkedListing(t, f, fazer.ID)
	if _, err := f.shop.RetireProviderListings(ctx, suppliers.FazerProduction, base.game.Slug, "dedup212-test", true, nil); !errors.Is(err, shop.ErrInvalid) {
		t.Fatal("FazerCards listings retired", err)
	}
	// The automation template is never retired: nothing could be created.
	report, err := f.shop.RetireProviderListings(ctx, suppliers.NexusProduction, base.game.Slug, "dedup212-test", true, nil)
	if err != nil || !slices.Equal(retirementIDs(report.Templates), []string{f.product.ID}) || len(report.Retire) != 0 || publishedIn(t, f, f.product.ID) != 1 {
		t.Fatal("automation template retired or misreported", report, err)
	}
	if _, err = f.shop.SaveAutomationRule(ctx, base.admin, base.game.ID, shop.AutomationRuleInput{Version: f.rule.Version, Enabled: true, MarkupBPS: 1500, Templates: map[string]string{"diamonds": automatic.ID}}); err != nil {
		t.Fatal(err)
	}
	report, err = f.shop.RetireProviderListings(ctx, suppliers.NexusProduction, base.game.Slug, "dedup212-test", false, nil)
	if err != nil || report.Executed || !slices.Equal(retirementIDs(report.Retire), []string{f.product.ID}) || len(report.Retired) != 0 || publishedIn(t, f, f.product.ID) != 1 {
		t.Fatal("dry run changed listings or misreported", report, err)
	}
	// A run bounded to other listings never touches this one.
	if report, err = f.shop.RetireProviderListings(ctx, suppliers.NexusProduction, base.game.Slug, "dedup212-test", true, []string{automatic.ID}); err != nil || len(report.Retire) != 0 || publishedIn(t, f, f.product.ID) != 1 {
		t.Fatal("bounded retirement touched an unlisted listing", report, err)
	}
	f.quote(t)
	report, err = f.shop.RetireProviderListings(ctx, suppliers.NexusProduction, base.game.Slug, "dedup212-test", true, []string{f.product.ID})
	if err != nil || !slices.Equal(retirementIDs(report.Deferred), []string{f.product.ID}) || publishedIn(t, f, f.product.ID) != 1 {
		t.Fatal("open checkout was interrupted", report, err)
	}
	base.auth.clock.Add(180)
	report, err = f.shop.RetireProviderListings(ctx, suppliers.NexusProduction, base.game.Slug, "dedup212-test", true, []string{f.product.ID})
	if err != nil || !slices.Equal(retirementIDs(report.Retired), []string{f.product.ID}) {
		t.Fatal("Nexus listing not retired", report, err)
	}
	retired, err := client.ShopProduct.Get(ctx, f.product.ID)
	if err != nil || retired.State != "archived" || retired.CurrentRelease != f.product.CurrentRelease || publishedIn(t, f, automatic.ID) != 1 {
		t.Fatal("retirement did not archive only the Nexus listing", err)
	}
	if _, err = f.shop.Published(ctx, base.game.Slug, f.product.ID); err == nil {
		t.Fatal("retired listing still sold")
	}
	if n, countErr := client.AuthAudit.Query().Where(authaudit.ActionEQ("shop_product_provider_retired"), authaudit.TargetIDEQ(f.product.ID), authaudit.ActorReferenceEQ("operator:dedup212-test")).Count(ctx); countErr != nil || n != 1 {
		t.Fatal("retirement not audited", countErr)
	}
	if _, err = f.shop.Change(ctx, base.admin, f.product.ID, retired.Version, "restore"); err != nil {
		t.Fatal("staff cannot restore a retired listing", err)
	}
	if count, countErr := client.SupplierPurchase.Query().Count(ctx); countErr != nil || count != 0 || f.reader.calls.Load() != 0 || f.fazer.calls.Load() != 0 {
		t.Fatal("retirement purchased", countErr)
	}
}
