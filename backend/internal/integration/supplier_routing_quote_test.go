//go:build integration

package integration

import (
	"context"
	"errors"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

// This adapter has only synthetic in-memory quote results. Its embedded create
// method is counted so an accidental purchase is observable without networking.
type routingQuoteProvider struct {
	*purchaseProvider
	quotes map[string]suppliers.Quote
	reads  atomic.Int32
	before func()
	// fail simulates a failed read (network, rate limit or outage).
	fail error
}

func (p *routingQuoteProvider) QuoteOffer(_ context.Context, product suppliers.Product, offerID string, quantity suppliers.Decimal) (suppliers.Quote, error) {
	p.reads.Add(1)
	if p.before != nil {
		p.before()
	}
	if p.fail != nil {
		return suppliers.Quote{}, p.fail
	}
	quote, ok := p.quotes[product.ID+"/"+offerID]
	if !ok {
		return suppliers.Quote{}, suppliers.ErrInvalid
	}
	quote.Quantity = quantity
	var err error
	quote.TotalCost, err = suppliers.Total(quote.Offer.Cost, quantity)
	return quote, err
}

type routingQuoteFixture struct {
	*routingPrepareFixture
	store      *shop.Store
	reader     *routingQuoteProvider
	fazerReads atomic.Int32
	public     shop.Definition
}

func newRoutingQuoteFixture(t *testing.T) *routingQuoteFixture {
	t.Helper()
	f := &routingQuoteFixture{routingPrepareFixture: newRoutingPrepareFixture(t)}
	ctx := t.Context()
	client := f.base.auth.client
	// Preparation's seed quote is not part of these fresh quote/count tests.
	if err := client.SupplierRoutingQuote.DeleteOneID(f.quote.ID).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	config := f.base.game.Configuration
	config.Discovery = &catalog.Discovery{Capabilities: catalog.Capabilities(config, false)}
	for i := range config.Discovery.Capabilities {
		if config.Discovery.Capabilities[i].Service == "shop" {
			config.Discovery.Capabilities[i].State = "active"
		}
	}
	saved, err := f.base.catalog.Mutate(ctx, f.base.admin, f.base.game.ID, "save", catalog.Change{Revision: f.base.game.Revision, Configuration: config})
	if err != nil {
		t.Fatal(err)
	}
	f.base.game, err = f.base.catalog.Mutate(ctx, f.base.admin, saved.ID, "publish", catalog.Change{Revision: saved.Revision})
	if err != nil {
		t.Fatal(err)
	}
	f.reader = &routingQuoteProvider{purchaseProvider: f.provider, quotes: map[string]suppliers.Quote{f.provider.quote.Product.ID + "/" + f.provider.quote.Offer.ID: f.provider.quote}}
	f.fazer.beforeQuote = func() { f.fazerReads.Add(1) }
	f.worker, err = supply.NewPurchaser(client, f.keys, []supply.PurchaseProvider{f.reader}, true, f.base.now)
	if err != nil {
		t.Fatal(err)
	}
	if err = f.worker.AddReadOnlyQuotes(f.fazer); err != nil {
		t.Fatal(err)
	}
	f.store = shopStore(f.base).WithSupplier(f.worker)
	f.public = shopDefinition()
	f.persistDefinition(t)
	return f
}

func (f *routingQuoteFixture) persistDefinition(t *testing.T) {
	t.Helper()
	public, err := shop.RoutingPublic(f.definition)
	if err != nil {
		t.Fatal(err)
	}
	f.public.Supplier, f.public.Recipient = public, nil
	f.public.Variants[0].MaxQuantity = 1
	if issues := shop.Validate(f.public, true); len(issues) != 0 {
		t.Fatal("invalid synthetic public release", issues)
	}
	ctx := t.Context()
	client := f.base.auth.client
	if _, err = client.SupplierRoutingBinding.UpdateOneID(f.quote.ReleaseID).SetData(&f.definition).Save(ctx); err != nil {
		t.Fatal(err)
	}
	// Direct SQL is isolated fixture setup for the not-yet-wired publication.
	if _, err = client.ExecContext(ctx, "UPDATE shop_product_releases SET data=? WHERE id=?", routingPrepareJSON(t, f.public), f.quote.ReleaseID); err != nil {
		t.Fatal(err)
	}
}

func (f *routingQuoteFixture) getQuote(ctx context.Context, principal *identity.Principal, quantity string) (shop.SupplierQuoteView, error) {
	return f.store.QuoteRouting(ctx, principal, f.base.game.Slug, f.purchase.ShopProductID, f.quote.ReleaseID, quantity)
}

func (f *routingQuoteFixture) acceptedQuote(t *testing.T, quantity string) shop.SupplierQuoteView {
	t.Helper()
	quote, err := f.getQuote(t.Context(), f.base.buyer, quantity)
	if err != nil {
		t.Fatal("shared quote failed", err)
	}
	return quote
}

type routingQuoteEffects struct{ orders, attempts, allocations, purchases, plans, jobs, secrets int }

func routingQuoteEffectCounts(t *testing.T, client *ent.Client) routingQuoteEffects {
	t.Helper()
	rows, err := client.QueryContext(t.Context(), `SELECT
 (SELECT COUNT(*) FROM orders), (SELECT COUNT(*) FROM payment_attempts),
 (SELECT COUNT(*) FROM payment_allocations), (SELECT COUNT(*) FROM supplier_purchases),
 (SELECT COUNT(*) FROM supplier_routing_plans), (SELECT COUNT(*) FROM jobs),
 (SELECT COUNT(*) FROM secret_bundles)`)
	if err != nil {
		t.Fatal(err)
	}
	defer func() {
		if closeErr := rows.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	}()
	var out routingQuoteEffects
	if !rows.Next() {
		t.Fatal("missing effect counts", rows.Err())
	}
	err = rows.Scan(&out.orders, &out.attempts, &out.allocations, &out.purchases, &out.plans, &out.jobs, &out.secrets)
	if err = errors.Join(err, rows.Err()); err != nil {
		t.Fatal(err)
	}
	return out
}

func (f *routingQuoteFixture) assertNoPurchaseEffects(t *testing.T, before routingQuoteEffects) {
	t.Helper()
	if after := routingQuoteEffectCounts(t, f.base.auth.client); after != before || f.provider.calls.Load() != 0 || f.fazer.calls.Load() != 0 || f.fazerReads.Load() != 0 {
		t.Fatal("quoting changed purchases/payments/jobs or contacted a paused source", before, after)
	}
}

func TestSupplierRoutingQuotePrivateSnapshotAndPausedSource(t *testing.T) {
	f := newRoutingQuoteFixture(t)
	before := routingQuoteEffectCounts(t, f.base.auth.client)
	// Even a failed read-only source must receive no quote call.
	f.fazer.quoteErr = context.DeadlineExceeded
	quote := f.acceptedQuote(t, "1")
	stored, err := f.base.auth.client.SupplierRoutingQuote.Get(t.Context(), quote.ID)
	if err != nil || stored.UserID != f.base.buyer.User.ID || stored.ShopProductID != f.purchase.ShopProductID || stored.ReleaseID != f.quote.ReleaseID || stored.OrderID != nil || stored.Data == nil {
		t.Fatal("quote lost its customer and release binding", err)
	}
	if quote.AmountMinor != "1234" || quote.Currency != "USD" || quote.Testing || stored.Data.HighestCost != "2" || stored.Data.MaximumCost != "2" || stored.Data.Observations[1].State != suppliers.ObservationPaused || stored.Data.Observations[1].TotalCost != "" || f.reader.reads.Load() != 1 {
		t.Fatal("read-only Fazer affected the charging promise")
	}
	if !quote.ExpiresAt.Equal(f.base.now().Add(time.Minute)) || !stored.ExpiresAt.Equal(quote.ExpiresAt) || suppliers.ValidateRoutingSnapshot(*stored.Data) != nil {
		t.Fatal("expiry exceeds observation or snapshot is inconsistent")
	}
	public := routingPrepareJSON(t, quote)
	for _, private := range []string{"nexus", "fazer", "merchant", "native_player", "synthetic-product", "total_cost", "maximum_cost", "markup", f.definition.Candidates[0].LinkID, f.definition.Candidates[1].Mapping.Binding.MerchantID} {
		if strings.Contains(public, private) {
			t.Fatal("public quote exposed private sourcing evidence")
		}
	}
	other, err := f.getQuote(t.Context(), f.base.other, "1")
	if err != nil {
		t.Fatal(err)
	}
	otherStored, err := f.base.auth.client.SupplierRoutingQuote.Get(t.Context(), other.ID)
	if err != nil || otherStored.UserID != f.base.other.User.ID || other.ID == quote.ID {
		t.Fatal("different customer reused a private quote", err)
	}
	f.assertNoPurchaseEffects(t, before)
}

func TestSupplierRoutingQuotePricingQuantityAndCostFloor(t *testing.T) {
	f := newRoutingQuoteFixture(t)
	ctx := t.Context()
	// Two eligible, distinct offers are both read; the more expensive determines
	// retail while the still-read-only Fazer candidate remains excluded.
	second := f.definition.Candidates[0]
	second.LinkID, second.Revision, second.Preference = uuid.NewString(), 1, 2
	second.Mapping.Binding.Product = f.provider.quote.Product
	second.Mapping.Binding.Product.ID = "synthetic-second-product"
	second.Mapping.Binding.Product.Offers = append([]suppliers.Offer(nil), f.provider.quote.Product.Offers...)
	second.Mapping.Binding.Product.Offers[0].Cost = "5"
	f.definition.Candidates = append(f.definition.Candidates, second)
	q := f.provider.quote
	q.Product, q.Offer = second.Mapping.Binding.Product, second.Mapping.Binding.Product.Offers[0]
	f.reader.quotes[q.Product.ID+"/"+q.Offer.ID] = q
	f.definition.OverrideMinor = ""
	f.persistDefinition(t)
	// Two different offers of one supplier are two products: never quoted
	// as one listing (owner, 30 October 2026), and nothing is read.
	reads := f.reader.reads.Load()
	if _, err := f.getQuote(ctx, f.base.buyer, "1"); !errors.Is(err, suppliers.ErrUnavailable) || f.reader.reads.Load() != reads {
		t.Fatal("two offers of one supplier quoted as one product", err)
	}
	// The eligible Nexus offer now costs 5; the read-only Fazer one stays excluded.
	f.definition.Candidates = f.definition.Candidates[:2]
	f.definition.Candidates[0].Mapping.Binding.Product.Offers = append([]suppliers.Offer(nil), f.definition.Candidates[0].Mapping.Binding.Product.Offers...)
	f.definition.Candidates[0].Mapping.Binding.Product.Offers[0].Cost = "5"
	raised := f.reader.quotes[f.provider.quote.Product.ID+"/"+f.provider.quote.Offer.ID]
	raised.Offer.Cost, raised.TotalCost = "5", "5"
	f.reader.quotes[raised.Product.ID+"/"+raised.Offer.ID] = raised
	f.persistDefinition(t)
	before := routingQuoteEffectCounts(t, f.base.auth.client)
	quote := f.acceptedQuote(t, "1")
	stored, err := f.base.auth.client.SupplierRoutingQuote.Get(ctx, quote.ID)
	if err != nil || quote.AmountMinor != "575" || stored.Data.HighestCost != "5" || stored.Data.MaximumCost != "5" {
		t.Fatal("retail did not use highest eligible cost plus 15 percent", err)
	}
	// With one eligible offer per listing there is no later read whose
	// deadline could extend an earlier one; that multi-offer case is retired.
	f.definition.Candidates = f.definition.Candidates[:2]
	f.definition.OverrideMinor = "700"
	rules := suppliers.Quantity{Kind: "multiple", Min: "1", Max: "4", Step: "1"}
	for i := range f.definition.Candidates {
		f.definition.Candidates[i].Mapping.Binding.Product.Offers[0].Quantity = rules
	}
	first := f.reader.quotes[f.provider.quote.Product.ID+"/"+f.provider.quote.Offer.ID]
	first.Offer.Quantity = rules
	f.reader.quotes[first.Product.ID+"/"+first.Offer.ID] = first
	f.persistDefinition(t)
	quote = f.acceptedQuote(t, "2")
	if quote.Quantity != "2" || quote.AmountMinor != "1400" {
		t.Fatal("unit override did not multiply exact quantity", quote.AmountMinor)
	}
	for _, quantity := range []string{"", "0", "1.5", "5", "-1", strings.Repeat("1", 65)} {
		reads := f.reader.reads.Load()
		if _, err = f.getQuote(ctx, f.base.buyer, quantity); err == nil || f.reader.reads.Load() != reads {
			t.Fatal("invalid quantity reached supplier reads", quantity, err)
		}
	}
	f.definition.OverrideMinor = "1234"
	first.Offer.Cost = "9.9991"
	f.reader.quotes[first.Product.ID+"/"+first.Offer.ID] = first
	f.persistDefinition(t)
	f.assertNoPurchaseEffects(t, before)
	if _, err = f.base.auth.client.User.UpdateOneID(f.base.admin.User.ID).SetRole(identity.RoleOwner).Save(ctx); err != nil {
		t.Fatal(err)
	}
	f.base.admin = f.base.auth.principalFromSession(t, f.base.admin)
	startDiscount(t, f.base, f.base.admin, discountRule(f.base, "Shared quote floor", 90, discounts.ScopeCategory, func(d *discounts.Definition) { d.Category = discounts.CategoryShop }))
	// Discount management may itself enqueue unrelated work; measure only quote.
	before = routingQuoteEffectCounts(t, f.base.auth.client)
	quote = f.acceptedQuote(t, "1")
	stored, err = f.base.auth.client.SupplierRoutingQuote.Get(ctx, quote.ID)
	if err != nil || quote.AmountMinor != "1000" || quote.OriginalMinor != "1234" || quote.Discount == nil || stored.Discount["floor_reason"] != discounts.FloorSupplierCost || stored.Data.AmountMinor != "1000" || suppliers.ValidateRoutingSnapshot(*stored.Data) != nil {
		t.Fatal("fresh ceil-to-cent cost floor or disclosure changed", err)
	}
	first.Offer.Cost = "13"
	f.reader.quotes[first.Product.ID+"/"+first.Offer.ID] = first
	if _, err = f.getQuote(ctx, f.base.buyer, "1"); err == nil {
		t.Fatal("fixed price below fresh cost accepted")
	}
	f.assertNoPurchaseEffects(t, before)
}

func TestSupplierRoutingQuoteAuthorityAndReleaseIsolation(t *testing.T) {
	f := newRoutingQuoteFixture(t)
	ctx := t.Context()
	client := f.base.auth.client
	before := routingQuoteEffectCounts(t, client)
	for _, principal := range []*identity.Principal{nil, f.base.admin, {User: f.base.buyer.User, Session: f.base.admin.Session}} {
		if _, err := f.getQuote(ctx, principal, "1"); err == nil {
			t.Fatal("non-customer portal quoted")
		}
	}
	for _, test := range []struct {
		name, change, restore string
		args, restored        []any
	}{
		{"paused game", "UPDATE games SET paused=TRUE WHERE id=?", "UPDATE games SET paused=FALSE WHERE id=?", []any{f.base.game.ID}, []any{f.base.game.ID}},
		{"unpublished game", "UPDATE games SET published=FALSE WHERE id=?", "UPDATE games SET published=TRUE WHERE id=?", []any{f.base.game.ID}, []any{f.base.game.ID}},
		{"paused product", "UPDATE shop_products SET state='paused' WHERE id=?", "UPDATE shop_products SET state='published' WHERE id=?", []any{f.purchase.ShopProductID}, []any{f.purchase.ShopProductID}},
		{"different release", "UPDATE shop_products SET current_release=? WHERE id=?", "UPDATE shop_products SET current_release=? WHERE id=?", []any{uuid.NewString(), f.purchase.ShopProductID}, []any{f.quote.ReleaseID, f.purchase.ShopProductID}},
		{"release owner", "UPDATE shop_product_releases SET product_id=? WHERE id=?", "UPDATE shop_product_releases SET product_id=? WHERE id=?", []any{uuid.NewString(), f.quote.ReleaseID}, []any{f.purchase.ShopProductID, f.quote.ReleaseID}},
		{"public requirements", "UPDATE shop_product_releases SET data=JSON_SET(data,'$.supplier.fields[0].label','Different recipient') WHERE id=?", "UPDATE shop_product_releases SET data=? WHERE id=?", []any{f.quote.ReleaseID}, []any{routingPrepareJSON(t, f.public), f.quote.ReleaseID}},
		{"disabled variant", "UPDATE shop_product_releases SET data=JSON_SET(data,'$.variants[0].enabled',FALSE) WHERE id=?", "UPDATE shop_product_releases SET data=? WHERE id=?", []any{f.quote.ReleaseID}, []any{routingPrepareJSON(t, f.public), f.quote.ReleaseID}},
		{"wrong currency", "UPDATE shop_product_releases SET data=JSON_SET(data,'$.variants[0].currency','EUR') WHERE id=?", "UPDATE shop_product_releases SET data=? WHERE id=?", []any{f.quote.ReleaseID}, []any{routingPrepareJSON(t, f.public), f.quote.ReleaseID}},
		{"wrong minimum", "UPDATE shop_product_releases SET data=JSON_SET(data,'$.variants[0].min_quantity',2) WHERE id=?", "UPDATE shop_product_releases SET data=? WHERE id=?", []any{f.quote.ReleaseID}, []any{routingPrepareJSON(t, f.public), f.quote.ReleaseID}},
		{"wrong maximum", "UPDATE shop_product_releases SET data=JSON_SET(data,'$.variants[0].max_quantity',2) WHERE id=?", "UPDATE shop_product_releases SET data=? WHERE id=?", []any{f.quote.ReleaseID}, []any{routingPrepareJSON(t, f.public), f.quote.ReleaseID}},
		{"shop service disabled", "UPDATE catalog_releases SET configuration=JSON_REMOVE(configuration,'$.discovery') WHERE id=?", "UPDATE catalog_releases SET configuration=? WHERE id=?", []any{f.base.game.CurrentRelease}, []any{routingPrepareJSON(t, f.base.game.Configuration), f.base.game.CurrentRelease}},
		{"customer suspended", "UPDATE users SET suspended=TRUE WHERE id=?", "UPDATE users SET suspended=FALSE WHERE id=?", []any{f.base.buyer.User.ID}, []any{f.base.buyer.User.ID}},
	} {
		t.Run(test.name, func(t *testing.T) {
			if _, err := client.ExecContext(ctx, test.change, test.args...); err != nil {
				t.Fatal(err)
			}
			reads := f.reader.reads.Load()
			_, err := f.getQuote(ctx, f.base.buyer, "1")
			if _, restoreErr := client.ExecContext(ctx, test.restore, test.restored...); restoreErr != nil {
				t.Fatal(restoreErr)
			}
			if err == nil || f.reader.reads.Load() != reads {
				t.Fatal("invalid authority reached upstream quote", err)
			}
		})
	}
	// Draft intent cannot invalidate a valid current shared publication.
	if _, err := client.ShopProduct.UpdateOneID(f.purchase.ShopProductID).SetSourcingMode("legacy").Save(ctx); err != nil {
		t.Fatal(err)
	}
	f.acceptedQuote(t, "1")
	legacy := f.definition.Candidates[0].Mapping.Binding
	if _, err := client.SupplierBinding.Create().SetID(f.quote.ReleaseID).SetReleaseID(f.quote.ReleaseID).SetShopProductID(f.purchase.ShopProductID).SetData(&legacy).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := f.getQuote(ctx, f.base.buyer, "1"); err == nil {
		t.Fatal("conflicting release bindings accepted")
	}
	f.assertNoPurchaseEffects(t, before)
}

func TestSupplierRoutingQuoteRechecksAfterNetwork(t *testing.T) {
	f := newRoutingQuoteFixture(t)
	ctx := t.Context()
	client := f.base.auth.client
	before := routingQuoteEffectCounts(t, client)
	for _, test := range []struct {
		name, change, restore string
		args, restored        []any
	}{
		{"source permission", "UPDATE supplier_connections SET purchases_enabled=FALSE WHERE id=?", "UPDATE supplier_connections SET purchases_enabled=TRUE WHERE id=?", []any{string(suppliers.NexusProduction)}, []any{string(suppliers.NexusProduction)}},
		{"publication changed", "UPDATE shop_products SET current_release=? WHERE id=?", "UPDATE shop_products SET current_release=? WHERE id=?", []any{uuid.NewString(), f.purchase.ShopProductID}, []any{f.quote.ReleaseID, f.purchase.ShopProductID}},
		{"customer suspended", "UPDATE users SET suspended=TRUE WHERE id=?", "UPDATE users SET suspended=FALSE WHERE id=?", []any{f.base.buyer.User.ID}, []any{f.base.buyer.User.ID}},
	} {
		t.Run(test.name, func(t *testing.T) {
			var mutationErr error
			f.reader.before = func() { _, mutationErr = client.ExecContext(ctx, test.change, test.args...) }
			_, err := f.getQuote(ctx, f.base.buyer, "1")
			f.reader.before = nil
			if _, restoreErr := client.ExecContext(ctx, test.restore, test.restored...); restoreErr != nil {
				t.Fatal(restoreErr)
			}
			if mutationErr != nil || err == nil {
				t.Fatal("network gap accepted stale authority", mutationErr, err)
			}
			if count, countErr := client.SupplierRoutingQuote.Query().Count(ctx); countErr != nil || count != 0 {
				t.Fatal("failed quote persisted", count, countErr)
			}
		})
	}
	f.assertNoPurchaseEffects(t, before)
}

func TestSupplierRoutingQuoteCombinedLimitAndConcurrency(t *testing.T) {
	f := newRoutingQuoteFixture(t)
	ctx := t.Context()
	client := f.base.auth.client
	for i := range 19 {
		var err error
		if i < 10 {
			_, err = client.SupplierQuote.Create().SetUserID(f.base.buyer.User.ID).SetShopProductID(f.purchase.ShopProductID).SetReleaseID(f.quote.ReleaseID).SetData(&f.provider.quote).SetAmountMinor("1234").SetExpiresAt(f.base.now().Add(time.Minute)).Save(ctx)
		} else {
			_, err = client.SupplierRoutingQuote.Create().SetUserID(f.base.buyer.User.ID).SetShopProductID(f.purchase.ShopProductID).SetReleaseID(f.quote.ReleaseID).SetData(&f.snapshot).SetExpiresAt(f.base.now().Add(time.Minute)).Save(ctx)
		}
		if err != nil {
			t.Fatal(err)
		}
	}
	before := routingQuoteEffectCounts(t, client)
	var accepted atomic.Int32
	var group sync.WaitGroup
	for range 4 {
		group.Go(func() {
			_, err := f.getQuote(ctx, f.base.buyer, "1")
			if err == nil {
				accepted.Add(1)
			} else if !errors.Is(err, identity.ErrLimited) {
				t.Error(err)
			}
		})
	}
	group.Wait()
	legacy, e1 := client.SupplierQuote.Query().Count(ctx)
	shared, e2 := client.SupplierRoutingQuote.Query().Count(ctx)
	if accepted.Load() != 1 || e1 != nil || e2 != nil || legacy+shared != 20 {
		t.Fatal("concurrent shared quote cap exceeded", accepted.Load(), legacy, shared, e1, e2)
	}
	reads := f.reader.reads.Load()
	if _, err := f.store.QuoteSupplier(ctx, f.base.buyer, f.base.game.Slug, f.purchase.ShopProductID, f.quote.ReleaseID, "1"); !errors.Is(err, identity.ErrLimited) {
		t.Fatal("legacy path ignored shared quote capacity", err)
	}
	if _, err := f.getQuote(ctx, f.base.buyer, "1"); !errors.Is(err, identity.ErrLimited) || f.reader.reads.Load() != reads {
		t.Fatal("shared path ignored combined quote capacity", err)
	}
	f.assertNoPurchaseEffects(t, before)
}
