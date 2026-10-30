//go:build integration

package integration

import (
	"reflect"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

func TestSupplierVoucherNoticesPublicDraftAndHistory(t *testing.T) {
	f := newRoutingPublicFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	originalDraft := routingPrepareMap(t, f.public)
	f.definition.Identity.Delivery, f.definition.Identity.Region = "code", "GLOBAL"
	f.definition.Fields = []suppliers.Field{}
	for i := range f.definition.Candidates {
		candidate := &f.definition.Candidates[i]
		candidate.Mapping.Identity = f.definition.Identity
		candidate.Mapping.Inputs = []suppliers.InputMapping{}
		product := &candidate.Mapping.Binding.Product
		product.Kind = "gift_card"
		product.Offers[0].Fields = []suppliers.Field{}
		product.Offers[0].SuggestedDelivery = "code"
		if candidate.Mapping.Binding.Connection == suppliers.FazerProduction {
			product.Source = &suppliers.SourceEvidence{Family: "gift_card", CategoryID: "mobile_legends_voucher_global", OfferID: product.Offers[0].ID}
		}
	}
	f.public.Variants[0].Region = "Global"
	f.persistDefinition(t)
	if _, err := client.ShopProduct.UpdateOneID(f.purchase.ShopProductID).SetDraft(routingPrepareMap(t, f.public)).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := client.SupplierRoutingBinding.Create().SetID(f.purchase.ShopProductID).SetShopProductID(f.purchase.ShopProductID).SetData(&f.definition).Save(ctx); err != nil {
		t.Fatal(err)
	}
	releaseBefore, err := client.ShopProductRelease.Get(ctx, f.quote.ReleaseID)
	if err != nil {
		t.Fatal(err)
	}
	orderBefore, err := client.Order.Get(ctx, f.purchase.ID)
	if err != nil {
		t.Fatal(err)
	}
	before := routingQuoteEffectCounts(t, client)
	public, err := f.store.Published(ctx, f.base.game.Slug, f.purchase.ShopProductID)
	if err != nil || !reflect.DeepEqual(public.Notices, []string{suppliers.MLBBGlobalVoucherRestriction}) {
		t.Fatal("public voucher notice missing", err)
	}
	page, err := f.store.Browse(ctx, shop.BrowseInput{Slug: f.base.game.Slug})
	if err != nil || len(page.Items) != 1 || !reflect.DeepEqual(page.Items[0], public) {
		t.Fatal("browse/detail notice parity lost", err)
	}
	draft, err := f.store.Draft(ctx, f.base.admin, f.purchase.ShopProductID)
	if err != nil || !reflect.DeepEqual(draft.Notices, public.Notices) {
		t.Fatal("staff current notice missing", err)
	}
	if _, err = f.store.Draft(ctx, f.base.buyer, f.purchase.ShopProductID); err == nil {
		t.Fatal("private draft exposed to customer")
	}
	releaseAfter, err := client.ShopProductRelease.Get(ctx, f.quote.ReleaseID)
	if err != nil || !reflect.DeepEqual(releaseBefore.Data, releaseAfter.Data) {
		t.Fatal("notice rewrote release", err)
	}
	orderAfter, err := client.Order.Get(ctx, f.purchase.ID)
	if err != nil || !reflect.DeepEqual(orderBefore.ShopSnapshot, orderAfter.ShopSnapshot) {
		t.Fatal("notice rewrote accepted order", err)
	}
	if f.reader.reads.Load() != 0 || f.fazerReads.Load() != 0 {
		t.Fatal("notice contacted supplier")
	}
	f.assertNoPurchaseEffects(t, before)
	if _, err = client.ShopProduct.UpdateOneID(f.purchase.ShopProductID).SetSourcingMode("legacy").Save(ctx); err != nil {
		t.Fatal(err)
	}
	draft, err = f.store.Draft(ctx, f.base.admin, f.purchase.ShopProductID)
	if err != nil || len(draft.Notices) != 0 {
		t.Fatal("prepared shared mapping changed legacy-only draft", err)
	}
	// Prepared source mappings can precede their adoption into a saved draft.
	// The existing direct top-up preview must not inherit a voucher's notice.
	if _, err = client.ShopProduct.UpdateOneID(f.purchase.ShopProductID).SetSourcingMode("shared").SetDraft(originalDraft).Save(ctx); err != nil {
		t.Fatal(err)
	}
	draft, err = f.store.Draft(ctx, f.base.admin, f.purchase.ShopProductID)
	if err != nil || len(draft.Notices) != 0 {
		t.Fatal("unadopted voucher mapping changed direct top-up preview", err)
	}
}

func TestSupplierVoucherNoticesPrivateImportScope(t *testing.T) {
	f := orderDB(t)
	_, reader := supplierFixture(t, f)
	reader.value.Connection = suppliers.FazerProduction
	reader.merchant = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
	store, err := supply.New(f.auth.client, f.auth.service, []supply.CatalogReader{reader}, f.now)
	if err != nil {
		t.Fatal(err)
	}
	product := &reader.value.Products[0]
	product.Kind = "gift_card"
	product.Source = &suppliers.SourceEvidence{Family: "gift_card", CategoryID: "mobile_legends_voucher_global", OfferID: "default"}
	product.Offers[0].SuggestedDelivery = "code"
	before := routingPrepareJSON(t, reader.value)
	ctx := t.Context()
	run, err := store.RequestImport(ctx, f.admin, suppliers.FazerProduction, uuid.NewString())
	if err != nil {
		t.Fatal(err)
	}
	if err = store.ImportHandler()(ctx, supplierImportJob(t, run.ID)); err != nil {
		t.Fatal(err)
	}
	page, err := store.Library(ctx, f.admin, suppliers.FazerProduction, supply.Filters{})
	if err != nil || len(page.Items) != 2 {
		t.Fatal("private import unavailable", err)
	}
	found := 0
	for _, item := range page.Items {
		if item.ID == product.ID {
			if !reflect.DeepEqual(item.Notices, []string{suppliers.MLBBGlobalVoucherRestriction}) {
				t.Fatal("private notice missing")
			}
			found++
		} else if len(item.Notices) != 0 {
			t.Fatal("unrelated product inherited restrictions")
		}
	}
	if found != 1 || before != routingPrepareJSON(t, reader.value) {
		t.Fatal("imported evidence mutated")
	}
	if _, err = store.Library(ctx, f.buyer, suppliers.FazerProduction, supply.Filters{}); err == nil {
		t.Fatal("private import exposed")
	}
}
