//go:build integration

package integration

import (
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestShopSubDollarAutomationPublishesExactMarkupAndReplays(t *testing.T) {
	f := automaticProcess(t)
	ctx, client := t.Context(), f.payment.base.auth.client
	product := cloneAutomaticProduct(t, f.provider.quote.Product)
	product.ID, product.Name, product.Offers[0].Cost = "mlbb:diamonds-global:19", "19 Diamonds", "0.34"
	f.importProducts(t, f.provider.quote.Product, product)
	counts := f.run(t)
	if counts["published"] != 1 || counts["updated"] != 1 || counts["exceptions"] != 0 {
		t.Fatal("sub-dollar automatic publication blocked", counts)
	}
	entries, err := client.ShopAutomationProduct.Query().All(ctx)
	if err != nil || len(entries) != 2 {
		t.Fatal("incorrect automatic registry", err)
	}
	for _, entry := range entries {
		if entry.ShopProductID == f.product.ID {
			continue
		}
		public, e := f.shop.Published(ctx, f.payment.base.game.Slug, entry.ShopProductID)
		if e != nil || !public.SupplierAvailable || public.Definition.Variants[0].UnitAmountMinor != "39" || public.From == nil || public.From.AmountMinor != "39" {
			t.Fatal("markup was raised or low-price product unavailable", public.From, e)
		}
	}
	before, err := client.ShopProductRelease.Query().Count(ctx)
	if err != nil {
		t.Fatal(err)
	}
	counts = f.run(t)
	after, err := client.ShopProductRelease.Query().Count(ctx)
	if err != nil || after != before || counts["unchanged"] != 2 || f.reader.calls.Load() != 0 {
		t.Fatal("replay changed publication or bought anything", counts, err)
	}
}

func TestShopSubDollarRoutingQuoteDiscountKeepsCostAndSnapshot(t *testing.T) {
	f := newRoutingQuoteFixture(t)
	ctx := t.Context()
	f.definition.OverrideMinor = ""
	first := f.reader.quotes[f.provider.quote.Product.ID+"/"+f.provider.quote.Offer.ID]
	first.Offer.Cost = "0.34"
	f.reader.quotes[first.Product.ID+"/"+first.Offer.ID] = first
	f.persistDefinition(t)
	before := routingQuoteEffectCounts(t, f.base.auth.client)
	quoted := f.acceptedQuote(t, "1")
	original, err := f.base.auth.client.SupplierRoutingQuote.Get(ctx, quoted.ID)
	if err != nil || quoted.AmountMinor != "39" || original.Data.HighestCost != "0.34" || suppliers.ValidateRoutingSnapshot(*original.Data) != nil {
		t.Fatal("sub-dollar routing quote invalid", quoted, err)
	}
	f.assertNoPurchaseEffects(t, before)
	startDiscount(t, f.base, f.base.admin, discountRule(f.base, "Small shop discount", 50, discounts.ScopeCategory, func(d *discounts.Definition) { d.Category = discounts.CategoryShop }))
	before = routingQuoteEffectCounts(t, f.base.auth.client)
	discounted := f.acceptedQuote(t, "1")
	stored, err := f.base.auth.client.SupplierRoutingQuote.Get(ctx, discounted.ID)
	if err != nil || discounted.AmountMinor != "34" || discounted.OriginalMinor != "39" || stored.Discount["floor_reason"] != discounts.FloorSupplierCost || suppliers.ValidateRoutingSnapshot(*stored.Data) != nil {
		t.Fatal("discount did not preserve exact fresh cost", discounted, err)
	}
	preserved, err := f.base.auth.client.SupplierRoutingQuote.Get(ctx, quoted.ID)
	if err != nil || sameJSON(t, preserved.Data) != sameJSON(t, original.Data) {
		t.Fatal("existing quote changed", err)
	}
	f.definition.OverrideMinor = "33"
	f.persistDefinition(t)
	if _, err = f.getQuote(ctx, f.base.buyer, "1"); err == nil {
		t.Fatal("under-cost override accepted")
	}
	f.assertNoPurchaseEffects(t, before)
}
