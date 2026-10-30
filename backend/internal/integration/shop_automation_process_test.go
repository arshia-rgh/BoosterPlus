//go:build integration

package integration

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierofferlink"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

type automaticProcessFixture struct {
	checkoutFixture
	reader *routingQuoteProvider
	fazer  *routingQuoteProvider
	rule   shop.AutomationRuleView
	lease  string
}

func automaticProcess(t *testing.T) *automaticProcessFixture {
	t.Helper()
	f := &automaticProcessFixture{checkoutFixture: shopAutomaticFixture(t)}
	ctx, base := t.Context(), f.payment.base
	keys, err := vault.NewKeyring("fixture", map[string][]byte{"fixture": []byte(strings.Repeat("k", 32))})
	if err != nil {
		t.Fatal(err)
	}
	f.reader = &routingQuoteProvider{purchaseProvider: &f.provider.purchaseProvider, quotes: map[string]suppliers.Quote{f.provider.quote.Product.ID + "/default": f.provider.quote}}
	f.worker, err = supply.NewPurchaser(base.auth.client, keys, []supply.PurchaseProvider{f.reader}, true, base.now)
	if err != nil {
		t.Fatal(err)
	}
	f.shop.WithSupplier(f.worker)
	f.rule, err = f.shop.SaveAutomationRule(ctx, base.admin, base.game.ID, shop.AutomationRuleInput{Enabled: true, MarkupBPS: 1500, Templates: map[string]string{"diamonds": f.product.ID}})
	if err != nil {
		t.Fatal(err)
	}
	f.lease = uuid.NewString()
	if _, err = base.auth.client.ShopAutomationRule.UpdateOneID(base.game.ID).SetLeaseOwner(f.lease).SetLeaseUntil(base.now().Add(6 * time.Minute)).Save(ctx); err != nil {
		t.Fatal(err)
	}
	return f
}

func (f *automaticProcessFixture) run(t *testing.T) map[string]int {
	t.Helper()
	next, counts, err := f.shop.RunShopAutomation(t.Context(), f.rule.GameID, f.rule.Version, f.lease, "")
	if err != nil || next != "" {
		t.Fatal("automatic processor", next, counts, err)
	}
	return counts
}

// runNexus runs the separate maintenance job for staff-published Nexus listings.
func (f *automaticProcessFixture) runNexus(t *testing.T) map[string]int {
	t.Helper()
	next, counts, err := f.shop.RunNexusMaintenance(t.Context(), f.rule.GameID, f.rule.Version, f.lease, "")
	if err != nil || next != "" {
		t.Fatal("Nexus maintenance", next, counts, err)
	}
	return counts
}

func cloneAutomaticProduct(t *testing.T, p suppliers.Product) suppliers.Product {
	t.Helper()
	raw, err := json.Marshal(p)
	if err != nil {
		t.Fatal(err)
	}
	var out suppliers.Product
	if err = json.Unmarshal(raw, &out); err != nil {
		t.Fatal(err)
	}
	return out
}

func (f *automaticProcessFixture) importProducts(t *testing.T, products ...suppliers.Product) {
	t.Helper()
	ctx, base := t.Context(), f.payment.base
	client := base.auth.client
	run, err := client.SupplierImport.Create().SetConnectionID(string(suppliers.NexusProduction)).SetMerchantID("101").SetCreatedBy(base.admin.User.ID).SetAuthVersion(base.admin.User.AuthVersion).SetState("complete").SetCreatedAt(base.now()).SetUpdatedAt(base.now()).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, product := range products {
		if _, err = client.SupplierItem.Create().SetImportID(run.ID).SetConnectionID(string(suppliers.NexusProduction)).SetProductID(product.ID).SetGameID(product.GameID).SetCategoryID(product.CategoryID).SetTitle(product.Name).SetData(&product).SetCreatedAt(base.now()).Save(ctx); err != nil {
			t.Fatal(err)
		}
		for _, offer := range product.Offers {
			f.reader.quotes[product.ID+"/"+offer.ID] = suppliers.Quote{Connection: suppliers.NexusProduction, MerchantID: "101", Product: product, Offer: offer, Quantity: "1", TotalCost: offer.Cost}
		}
	}
	if _, err = client.SupplierConnection.UpdateOneID(string(suppliers.NexusProduction)).SetCurrentImport(run.ID).AddVersion(1).Save(ctx); err != nil {
		t.Fatal(err)
	}
}

// FazerCards products are published automatically; Nexus products never are.
// The staff-published Nexus listing is kept current only by its separate job.
func TestShopAutomaticProcessorAdoptsAndPublishesWithoutDuplicates(t *testing.T) {
	f := automaticProcess(t)
	ctx, client := t.Context(), f.payment.base.auth.client
	oldRelease, err := client.ShopProductRelease.Get(ctx, f.product.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	nexus := cloneAutomaticProduct(t, f.provider.quote.Product)
	nexus.ID, nexus.Name, nexus.Offers[0].Cost = "mlbb:diamonds-global:172", "172 Diamonds", "2"
	f.importProducts(t, f.provider.quote.Product, nexus)
	f.importFazer(t, fazerMLBBProduct("mobile_legends_global", "156_16_diamonds", "156 + 16 Diamonds", "2", fazerGlobalNote))
	if counts := f.run(t); counts["published"] != 1 || counts["updated"] != 0 {
		t.Fatal("FazerCards product not published automatically", counts)
	}
	if counts := f.runNexus(t); counts["published"] != 0 || counts["updated"] != 1 {
		t.Fatal("staff-published Nexus listing not kept current, or a Nexus product published", counts)
	}
	if n, e := client.SupplierOfferLink.Query().Where(supplierofferlink.ProductIDEQ(nexus.ID)).Count(ctx); e != nil || n != 0 {
		t.Fatal("unpublished Nexus product was linked automatically", n, e)
	}
	registry, err := client.ShopPublicIdentity.Query().All(ctx)
	if err != nil || len(registry) != 2 {
		t.Fatal("exact identity registry missing", err)
	}
	for _, entry := range registry {
		row, e := client.ShopProduct.Get(ctx, entry.ShopProductID)
		if e != nil || row.State != "published" {
			t.Fatal("automatic listing not published", e)
		}
		binding, e := client.SupplierRoutingBinding.Get(ctx, row.CurrentRelease)
		if e != nil || binding.Data.Pricing == nil || binding.Data.MarkupBPS != 1500 || len(binding.Data.Candidates) != 1 {
			t.Fatal("immutable single-provider source missing", e)
		}
		public, e := f.shop.Published(ctx, f.payment.base.game.Slug, row.ID)
		if e != nil || !public.SupplierAvailable || public.Definition.Variants[0].Region != "Global" || public.Definition.Asset != f.product.Definition.Asset {
			t.Fatal("automatic listing availability/artwork", e)
		}
		want := "230" // FazerCards cost 2 plus 15%.
		if row.ID == f.product.ID {
			want = "1234" // Existing manual retail override is never discarded.
		} else if binding.Data.Candidates[0].Mapping.Binding.Connection != suppliers.FazerProduction || !strings.Contains(public.Definition.Description, "Not available for accounts in BR, ID, MY, PH, RU, SG") {
			t.Fatal("FazerCards listing lost its provider or restriction note")
		}
		if public.Definition.Variants[0].UnitAmountMinor != want {
			t.Fatal("incorrect markup or lost fixed override", public.Definition.Variants[0].UnitAmountMinor)
		}
	}
	before, err := client.ShopProductRelease.Query().Count(ctx)
	if err != nil {
		t.Fatal(err)
	}
	fazerAgain, nexusAgain := f.run(t), f.runNexus(t)
	after, err := client.ShopProductRelease.Query().Count(ctx)
	if err != nil || before != after || fazerAgain["unchanged"] != 1 || nexusAgain["unchanged"] != 1 {
		t.Fatal("replay manufactured duplicate listings/releases", fazerAgain, nexusAgain, err)
	}
	preserved, err := client.ShopProductRelease.Get(ctx, oldRelease.ID)
	if err != nil || sameJSON(t, preserved.Data) != sameJSON(t, oldRelease.Data) || f.reader.calls.Load() != 0 || f.fazer.calls.Load() != 0 {
		t.Fatal("old evidence mutated or provider purchase occurred", err)
	}
}

func TestShopAutomaticProcessorPreservesPrivateDraftOverrideAndStaffPause(t *testing.T) {
	f := automaticProcess(t)
	ctx, client := t.Context(), f.payment.base.auth.client
	row, err := client.ShopProduct.Get(ctx, f.product.ID)
	if err != nil {
		t.Fatal(err)
	}
	draft := row.Draft
	draft["title"] = "Unpublished staff wording"
	row, err = client.ShopProduct.UpdateOne(row).SetDraft(draft).AddVersion(1).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if counts := f.runNexus(t); counts["updated"] != 1 {
		t.Fatal("existing listing not adopted", counts)
	}
	current, err := client.ShopProduct.Get(ctx, row.ID)
	if err != nil || sameJSON(t, current.Draft) != sameJSON(t, draft) || current.SourcingMode != row.SourcingMode {
		t.Fatal("private draft overwritten", err)
	}
	public, err := f.shop.Published(ctx, f.payment.base.game.Slug, row.ID)
	if err != nil || public.Definition.Title == "Unpublished staff wording" || public.Definition.Variants[0].UnitAmountMinor != "1234" {
		t.Fatal("draft or override leaked into publication", err)
	}
	if _, err = client.ShopProduct.UpdateOne(current).SetState("paused").AddVersion(1).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if counts := f.runNexus(t); counts["deferred"] != 1 {
		t.Fatal("staff pause lost", counts)
	}
	paused, err := client.ShopProduct.Get(ctx, row.ID)
	if err != nil || paused.State != "paused" || paused.CurrentRelease != current.CurrentRelease {
		t.Fatal("paused listing republished", err)
	}
}

func TestShopAutomaticProcessorPreservesActiveQuotes(t *testing.T) {
	f := automaticProcess(t)
	f.quote(t)
	reads := f.reader.reads.Load()
	counts := f.runNexus(t)
	if counts["deferred"] != 1 || counts["updated"] != 0 {
		t.Fatal("active checkout quote superseded", counts)
	}
	row, err := f.payment.base.auth.client.ShopProduct.Get(t.Context(), f.product.ID)
	if err != nil || row.CurrentRelease != f.product.CurrentRelease || f.reader.reads.Load() != reads {
		t.Fatal("open quote reached publication/read", err)
	}
}

func TestShopAutomaticProcessorPreservesPrivateRoutingDraft(t *testing.T) {
	f := automaticProcess(t)
	ctx, client := t.Context(), f.payment.base.auth.client
	f.runNexus(t)
	private, err := client.SupplierRoutingBinding.Get(ctx, f.product.ID)
	if err != nil {
		t.Fatal(err)
	}
	private.Data.MarkupBPS = 3500
	if _, err = client.SupplierRoutingBinding.UpdateOne(private).SetData(private.Data).Save(ctx); err != nil {
		t.Fatal(err)
	}
	row, err := client.ShopProduct.UpdateOneID(f.product.ID).AddVersion(1).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	changed := cloneAutomaticProduct(t, f.provider.quote.Product)
	changed.Offers[0].Fields[0].ID, changed.Offers[0].Fields[0].Label = "user_id", "User ID"
	f.importProducts(t, changed)
	if counts := f.runNexus(t); counts["updated"] != 1 {
		t.Fatal("known public input was not refreshed", counts)
	}
	stillPrivate, err := client.SupplierRoutingBinding.Get(ctx, f.product.ID)
	if err != nil || sameJSON(t, stillPrivate.Data) != sameJSON(t, private.Data) {
		t.Fatal("private sourcing/pricing decision overwritten", err)
	}
	current, err := client.ShopProduct.Get(ctx, row.ID)
	if err != nil || current.CurrentRelease == row.CurrentRelease || sameJSON(t, current.Draft) != sameJSON(t, row.Draft) {
		t.Fatal("private customer form overwritten", err)
	}
	public, err := client.SupplierRoutingBinding.Get(ctx, current.CurrentRelease)
	if err != nil || public.Data.MarkupBPS != 1500 {
		t.Fatal("private markup was published without approval", err)
	}
}

func TestShopAutomaticProcessorRechecksAuthorAfterQuote(t *testing.T) {
	f := automaticProcess(t)
	client, base := f.payment.base.auth.client, f.payment.base
	f.reader.before = func() {
		if _, err := client.User.UpdateOneID(base.admin.User.ID).SetSuspended(true).AddAuthVersion(1).Save(t.Context()); err != nil {
			t.Error(err)
		}
	}
	counts := f.runNexus(t)
	if counts["deferred"] != 1 || counts["updated"] != 0 {
		t.Fatal("revoked rule author published", counts)
	}
	row, err := client.ShopProduct.Get(t.Context(), f.product.ID)
	if err != nil || row.CurrentRelease != f.product.CurrentRelease || f.reader.reads.Load() != 1 {
		t.Fatal("revocation fence incorrect", err)
	}
}

func TestShopAutomaticProcessorSafeFieldChangeCreatesImmutableMapping(t *testing.T) {
	f := automaticProcess(t)
	ctx, client := t.Context(), f.payment.base.auth.client
	f.runNexus(t)
	previous, err := client.ShopProduct.Get(ctx, f.product.ID)
	if err != nil {
		t.Fatal(err)
	}
	oldBinding, err := client.SupplierRoutingBinding.Get(ctx, previous.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	changed := cloneAutomaticProduct(t, f.provider.quote.Product)
	changed.Offers[0].Fields[0].ID, changed.Offers[0].Fields[0].Label = "user_id", "User ID"
	f.importProducts(t, changed)
	counts := f.runNexus(t)
	if counts["updated"] != 1 {
		t.Fatal("known alias not captured automatically", counts)
	}
	current, err := client.ShopProduct.Get(ctx, f.product.ID)
	if err != nil || current.CurrentRelease == previous.CurrentRelease {
		t.Fatal("changed fields rewrote old release", err)
	}
	binding, err := client.SupplierRoutingBinding.Get(ctx, current.CurrentRelease)
	if err != nil || binding.Data.Candidates[0].Mapping.Inputs[0].ProviderFieldID != "user_id" || binding.Data.Fields[0].ID != "player_id" {
		t.Fatal("canonical input mapping lost", err)
	}
	old, err := client.SupplierRoutingBinding.Get(ctx, oldBinding.ID)
	if err != nil || sameJSON(t, old.Data) != sameJSON(t, oldBinding.Data) {
		t.Fatal("accepted historical mapping changed", err)
	}
	unsafe := cloneAutomaticProduct(t, changed)
	unsafe.Offers[0].Fields[0].Secret, unsafe.Offers[0].Fields[0].Label = true, "Password"
	f.importProducts(t, unsafe)
	counts = f.runNexus(t)
	if counts["exceptions"] != 1 || counts["updated"] != 0 {
		t.Fatal("unknown credential field published", counts)
	}
}

func TestShopAutomaticProcessorStaleOptionalCatalogDoesNotBlockHealthySource(t *testing.T) {
	f := automaticProcess(t)
	ctx, base := t.Context(), f.payment.base
	reader := &purchaseProvider{connection: suppliers.FazerProduction, merchant: strings.Repeat("a", 64)}
	if err := f.worker.AddReadOnlyQuotes(reader); err != nil {
		t.Fatal(err)
	}
	old := base.now().Add(-2 * time.Hour)
	run, err := base.auth.client.SupplierImport.Create().SetConnectionID(string(suppliers.FazerProduction)).SetMerchantID(reader.merchant).SetCreatedBy(base.admin.User.ID).SetAuthVersion(base.admin.User.AuthVersion).SetState("complete").SetCreatedAt(old).SetUpdatedAt(old).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = base.auth.client.SupplierConnection.Create().SetID(string(suppliers.FazerProduction)).SetMerchantID(reader.merchant).SetCurrentImport(run.ID).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if counts := f.run(t); counts["published"] != 0 || counts["exceptions"] != 0 {
		t.Fatal("stale FazerCards catalog published or failed", counts)
	}
	if counts := f.runNexus(t); counts["updated"] != 1 || counts["exceptions"] != 0 {
		t.Fatal("stale FazerCards catalog blocked the separate Nexus job", counts)
	}
	if reader.calls.Load() != 0 || f.reader.calls.Load() != 0 {
		t.Fatal("catalog maintenance purchased")
	}
}

// Compile-time fixtures retain provider-only interfaces; no HTTP is involved.
var _ supply.QuoteProvider = (*routingQuoteProvider)(nil)
