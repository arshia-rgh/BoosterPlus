//go:build integration

package integration

import (
	"context"
	"errors"
	"reflect"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplieritem"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func routingAdoptInput(t *testing.T, f checkoutFixture) shop.RoutingDraftInput {
	t.Helper()
	base := f.payment.base
	connection, err := base.auth.client.SupplierConnection.Get(t.Context(), string(f.preparation.Connection))
	if err != nil {
		t.Fatal(err)
	}
	return shop.RoutingDraftInput{Version: f.product.Version, Identity: suppliers.ProductIdentity{GameID: base.game.ID, Edition: "synthetic-edition", Benefit: "diamonds", Units: "86", Region: "Test region", Delivery: "id", Conditions: []string{"Synthetic ordinary top-up; no first-purchase bonus."}}, Fields: []suppliers.Field{{ID: "player_id", Label: "Player ID", Kind: "text", Required: true, Options: []suppliers.Option{}}}, Sources: []shop.RoutingSourceReview{{Connection: f.preparation.Connection, ConnectionVersion: connection.Version, ImportID: connection.CurrentImport, ProductID: f.preparation.ProductID, OfferID: f.preparation.OfferID, Inputs: []suppliers.InputMapping{{FieldID: "player_id", ProviderFieldID: "player_id"}}}}}
}

func saveRoutingAdoption(t *testing.T, f checkoutFixture, input shop.RoutingDraftInput) (shop.RoutingDraftView, shop.RoutingAdoption) {
	t.Helper()
	return saveRoutingAdoptionContext(t.Context(), t, f, input)
}

func saveRoutingAdoptionContext(ctx context.Context, t *testing.T, f checkoutFixture, input shop.RoutingDraftInput) (shop.RoutingDraftView, shop.RoutingAdoption) {
	t.Helper()
	view, err := f.shop.SaveRoutingDraft(ctx, f.payment.base.admin, f.product.ID, input)
	if err != nil {
		t.Fatal(err)
	}
	return view, shop.RoutingAdoption{Version: view.Version, BindingID: f.product.ID}
}

func TestSupplierRoutingAdoptionPreservesAuthoredAndPublishedHistory(t *testing.T) {
	f := nexusCheckoutFixtureConnection(t, false, nil, nil, suppliers.NexusProduction)
	ctx := t.Context()
	base := f.payment.base
	client := base.auth.client
	oldQuote := f.quote(t)
	oldRelease, err := client.ShopProductRelease.Get(ctx, f.product.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	oldBinding, err := client.SupplierBinding.Get(ctx, f.product.ID)
	if err != nil {
		t.Fatal(err)
	}
	oldPublishedBinding, err := client.SupplierBinding.Get(ctx, f.product.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	input := routingAdoptInput(t, f)
	input.Pricing = &shop.RoutingPricing{MarkupBPS: 1500}
	// One product sells one supplier offer; a second equivalent offer is refused.
	both := input
	both.Sources = append(append([]shop.RoutingSourceReview{}, input.Sources...), routingFazerSource(t, base))
	if _, err = f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, both); !oneSupplierOfferRefused(err) {
		t.Fatal("second supplier offer accepted", err)
	}
	if count, countErr := client.SupplierOfferRevision.Query().Count(ctx); countErr != nil || count != 0 {
		t.Fatal("refused review left revisions", countErr)
	}
	view, request := saveRoutingAdoption(t, f, input)
	privateBefore := routingPrepareJSON(t, view.Definition)
	adopted, err := f.shop.AdoptRoutingDraft(ctx, base.admin, f.product.ID, request)
	if err != nil {
		t.Fatal(err)
	}
	if adopted.Version != request.Version+1 || adopted.State != f.product.State || adopted.CurrentRelease != f.product.CurrentRelease || adopted.Definition.Reviewed || adopted.Definition.Supplier == nil || len(adopted.Definition.Variants) != 1 || adopted.Definition.Variants[0].UnitAmountMinor != "116" || adopted.Definition.Variants[0].Region != input.Identity.Region || len(adopted.Definition.Recipient) != 0 {
		t.Fatal("adoption did not create the private canonical draft")
	}
	want, got := f.product.Definition, adopted.Definition
	if want.Title != got.Title || want.Description != got.Description || want.Category != got.Category || want.Asset != got.Asset || want.AssetAlt != got.AssetAlt || want.AssetSource != got.AssetSource || !reflect.DeepEqual(want.Policy, got.Policy) {
		t.Fatal("adoption replaced authored copy, artwork or terms")
	}
	row, err := client.ShopProduct.Get(ctx, f.product.ID)
	if err != nil || row.SourcingMode != "shared" {
		t.Fatal("private source mode not adopted", err)
	}
	privateAfter, err := client.SupplierRoutingBinding.Get(ctx, f.product.ID)
	if err != nil || routingPrepareJSON(t, privateAfter.Data) != privateBefore || privateAfter.ReleaseID != nil {
		t.Fatal("adoption rewrote or published reviewed source evidence", err)
	}
	sameRelease, err := client.ShopProductRelease.Get(ctx, oldRelease.ID)
	if err != nil || routingPrepareJSON(t, sameRelease.Data) != routingPrepareJSON(t, oldRelease.Data) {
		t.Fatal("existing public release changed", err)
	}
	for _, old := range []struct{ id, data string }{{oldBinding.ID, routingPrepareJSON(t, oldBinding.Data)}, {oldPublishedBinding.ID, routingPrepareJSON(t, oldPublishedBinding.Data)}} {
		binding, readErr := client.SupplierBinding.Get(ctx, old.id)
		if readErr != nil || routingPrepareJSON(t, binding.Data) != old.data {
			t.Fatal("legacy binding changed", readErr)
		}
	}
	if len(adopted.Stocks) != len(f.product.Stocks) {
		t.Fatal("adoption invented stock")
	}
	if count, countErr := client.SupplierOfferRevision.Query().Count(ctx); countErr != nil || count != 1 {
		t.Fatal("adoption rewrote source revisions", countErr)
	}
	if count, countErr := client.SupplierRoutingPlan.Query().Count(ctx); countErr != nil || count != 0 {
		t.Fatal("adoption created a customer obligation", countErr)
	}
	if count, countErr := client.SupplierPurchase.Query().Count(ctx); countErr != nil || count != 0 {
		t.Fatal("adoption created a supplier purchase", countErr)
	}
	// A quote accepted against the unchanged legacy publication still uses its
	// immutable release and price, regardless of the private draft's new mode.
	reserved, err := f.shop.ReserveSupplier(ctx, base.buyer, base.game.Slug, f.product.ID, f.acceptance(oldQuote))
	if err != nil || reserved.Purchase.AmountMinor != "1234" || f.provider.calls.Load() != 0 {
		t.Fatal("private adoption broke legacy checkout or spent funds", err)
	}
}

func TestSupplierRoutingAdoptionRequiresRecentStaffAndExactVersion(t *testing.T) {
	f := nexusCheckoutFixtureConnection(t, false, nil, nil, suppliers.NexusProduction)
	ctx := t.Context()
	base := f.payment.base
	if _, err := f.shop.AdoptRoutingDraft(ctx, base.admin, f.product.ID, shop.RoutingAdoption{Version: f.product.Version, BindingID: f.product.ID}); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("adoption did not require a saved reviewed binding", err)
	}
	_, request := saveRoutingAdoption(t, f, routingAdoptInput(t, f))
	for _, principal := range []*identity.Principal{nil, base.buyer, {User: base.admin.User, Session: base.buyer.Session}} {
		if _, err := f.shop.AdoptRoutingDraft(ctx, principal, f.product.ID, request); err == nil {
			t.Fatal("nonstaff identity adopted a private source")
		}
	}
	bad := request
	bad.BindingID = uuid.NewString()
	if _, err := f.shop.AdoptRoutingDraft(ctx, base.admin, f.product.ID, bad); err == nil {
		t.Fatal("another private binding accepted")
	}
	bad = request
	bad.Version--
	if _, err := f.shop.AdoptRoutingDraft(ctx, base.admin, f.product.ID, bad); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("stale editor version accepted", err)
	}
	now := time.Unix(base.auth.clock.Load(), 0)
	old := now.Add(-identity.RecentTTL - time.Minute)
	if _, err := base.auth.client.AuthSession.UpdateOneID(base.admin.Session.ID).SetAuthenticatedAt(old).SetMfaVerifiedAt(old).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := f.shop.AdoptRoutingDraft(ctx, base.admin, f.product.ID, request); !errors.Is(err, identity.ErrRecent) {
		t.Fatal("recent staff verification not required", err)
	}
	if _, err := base.auth.client.AuthSession.UpdateOneID(base.admin.Session.ID).SetAuthenticatedAt(now).SetMfaVerifiedAt(now).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := base.auth.client.User.UpdateOneID(base.admin.User.ID).SetRole(identity.RoleOwner).Save(ctx); err != nil {
		t.Fatal(err)
	}
	owner := base.auth.principalFromSession(t, base.admin)
	adopted, err := f.shop.AdoptRoutingDraft(ctx, owner, f.product.ID, request)
	if err != nil || adopted.Version != request.Version+1 {
		t.Fatal("owner could not adopt reviewed draft", err)
	}
	if _, err = f.shop.AdoptRoutingDraft(ctx, owner, f.product.ID, request); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("adoption reused a consumed version", err)
	}
}

func TestSupplierRoutingAdoptionRevalidatesCurrentSourceAndRevision(t *testing.T) {
	f := nexusCheckoutFixtureConnection(t, false, nil, nil, suppliers.NexusProduction)
	ctx := t.Context()
	base := f.payment.base
	client := base.auth.client
	input := routingAdoptInput(t, f)
	both := input
	both.Sources = append(append([]shop.RoutingSourceReview{}, input.Sources...), routingFazerSource(t, base))
	if _, err := f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, both); !oneSupplierOfferRefused(err) {
		t.Fatal("second supplier offer accepted", err)
	}
	view, request := saveRoutingAdoption(t, f, input)
	candidate := view.Definition.Candidates[0]
	link, err := client.SupplierOfferLink.Get(ctx, candidate.LinkID)
	if err != nil {
		t.Fatal(err)
	}
	revision, err := client.SupplierOfferRevision.Get(ctx, link.CurrentRevision)
	if err != nil {
		t.Fatal(err)
	}
	item, err := client.SupplierItem.Query().Where(supplieritem.ImportIDEQ(input.Sources[0].ImportID), supplieritem.ProductIDEQ(input.Sources[0].ProductID)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, test := range []struct {
		name, statement, restore string
		args, previous           []any
	}{
		{"game archived", "UPDATE games SET archived=TRUE WHERE id=?", "UPDATE games SET archived=FALSE WHERE id=?", []any{base.game.ID}, []any{base.game.ID}},
		{"product archived", "UPDATE shop_products SET state='archived' WHERE id=?", "UPDATE shop_products SET state='published' WHERE id=?", []any{f.product.ID}, []any{f.product.ID}},
		{"merchant rotated", "UPDATE supplier_connections SET merchant_id='102' WHERE id=?", "UPDATE supplier_connections SET merchant_id=? WHERE id=?", []any{string(suppliers.NexusProduction)}, []any{candidate.Mapping.Binding.MerchantID, string(suppliers.NexusProduction)}},
		{"import superseded", "UPDATE supplier_connections SET current_import=? WHERE id=?", "UPDATE supplier_connections SET current_import=? WHERE id=?", []any{uuid.NewString(), string(suppliers.NexusProduction)}, []any{input.Sources[0].ImportID, string(suppliers.NexusProduction)}},
		{"import incomplete", "UPDATE supplier_imports SET state='loading' WHERE id=?", "UPDATE supplier_imports SET state='complete' WHERE id=?", []any{input.Sources[0].ImportID}, []any{input.Sources[0].ImportID}},
		{"link removed", "UPDATE supplier_offer_links SET enabled=FALSE WHERE id=?", "UPDATE supplier_offer_links SET enabled=TRUE WHERE id=?", []any{link.ID}, []any{link.ID}},
		{"link version changed", "UPDATE supplier_offer_links SET version=version+1 WHERE id=?", "UPDATE supplier_offer_links SET version=? WHERE id=?", []any{link.ID}, []any{link.Version, link.ID}},
		{"link wrong owner", "UPDATE supplier_offer_links SET shop_product_id=? WHERE id=?", "UPDATE supplier_offer_links SET shop_product_id=? WHERE id=?", []any{uuid.NewString(), link.ID}, []any{f.product.ID, link.ID}},
		{"revision pointer changed", "UPDATE supplier_offer_links SET current_revision=? WHERE id=?", "UPDATE supplier_offer_links SET current_revision=? WHERE id=?", []any{uuid.NewString(), link.ID}, []any{link.CurrentRevision, link.ID}},
		{"revision identity changed", "UPDATE supplier_offer_revisions SET identity_digest=? WHERE id=?", "UPDATE supplier_offer_revisions SET identity_digest=? WHERE id=?", []any{strings.Repeat("b", 64), revision.ID}, []any{revision.IdentityDigest, revision.ID}},
		{"revision body changed", "UPDATE supplier_offer_revisions SET data=JSON_SET(data,'$.binding.override_minor','9999') WHERE id=?", "UPDATE supplier_offer_revisions SET data=? WHERE id=?", []any{revision.ID}, []any{routingPrepareJSON(t, revision.Data), revision.ID}},
		{"trusted cost changed", "UPDATE supplier_items SET data=JSON_SET(data,'$.offers[0].cost','99') WHERE id=?", "UPDATE supplier_items SET data=? WHERE id=?", []any{item.ID}, []any{routingPrepareJSON(t, item.Data), item.ID}},
		{"source input changed", "UPDATE supplier_items SET data=JSON_SET(data,'$.offers[0].fields[0].pattern','^[0-9]+$') WHERE id=?", "UPDATE supplier_items SET data=? WHERE id=?", []any{item.ID}, []any{routingPrepareJSON(t, item.Data), item.ID}},
		// The former second-source case (unsupported FazerCards requirements)
		// no longer applies: the product links only its Nexus offer.
	} {
		t.Run(test.name, func(t *testing.T) {
			if _, changeErr := client.ExecContext(ctx, test.statement, test.args...); changeErr != nil {
				t.Fatal(changeErr)
			}
			_, adoptErr := f.shop.AdoptRoutingDraft(ctx, base.admin, f.product.ID, request)
			if _, restoreErr := client.ExecContext(ctx, test.restore, test.previous...); restoreErr != nil {
				t.Fatal(restoreErr)
			}
			if adoptErr == nil {
				t.Fatal("changed source authority was adopted")
			}
			row, readErr := client.ShopProduct.Get(ctx, f.product.ID)
			if readErr != nil || row.Version != request.Version || row.SourcingMode != "legacy" {
				t.Fatal("failed adoption changed the product", readErr)
			}
		})
	}
	// Release metadata does not regain authority through the adoption check.
	metadataOnly := *item.Data
	unreleased := false
	metadataOnly.IsReleased = &unreleased
	if _, err = client.ExecContext(ctx, "UPDATE supplier_items SET data=? WHERE id=?", routingPrepareJSON(t, metadataOnly), item.ID); err != nil {
		t.Fatal(err)
	}
	if _, err = f.shop.AdoptRoutingDraft(ctx, base.admin, f.product.ID, request); err != nil {
		t.Fatal("non-authoritative release metadata blocked adoption", err)
	}
}

func TestSupplierRoutingAdoptionPricesCommonQuantityWithoutChangingOverride(t *testing.T) {
	f := nexusCheckoutFixtureConnection(t, false, nil, nil, suppliers.NexusProduction)
	ctx := t.Context()
	base := f.payment.base
	input := routingAdoptInput(t, f)
	item, err := base.auth.client.SupplierItem.Query().Where(supplieritem.ImportIDEQ(input.Sources[0].ImportID), supplieritem.ProductIDEQ(input.Sources[0].ProductID)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, test := range []struct {
		name, cost, override, amount string
		quantity                     suppliers.Quantity
		rejectSave                   bool
	}{
		{"low unit with valid minimum", "0.20", "", "230", suppliers.Quantity{Kind: "multiple", Min: "10", Max: "100", Step: "1"}, false},
		{"low unit override with valid minimum", "0.20", "25", "250", suppliers.Quantity{Kind: "multiple", Min: "10", Max: "100", Step: "1"}, false},
		{"markup", "1.005", "", "116", suppliers.Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}, false},
		{"multiple exact override", "2", "300", "600", suppliers.Quantity{Kind: "multiple", Min: "2", Max: "8", Step: "2"}, false},
		{"fractional exact override", "3", "500", "250", suppliers.Quantity{Kind: "multiple", Min: "0.5", Max: "8", Step: "0.5"}, false},
		{"sub-dollar markup", "0.10", "", "12", suppliers.Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}, false},
		{"fractional sub-dollar override", "0.10", "150", "75", suppliers.Quantity{Kind: "multiple", Min: "0.5", Max: "8", Step: "0.5"}, false},
		{"override below cost", "0.34", "33", "", suppliers.Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}, true},
		{"empty quantity set", "2", "300", "", suppliers.Quantity{Kind: "multiple", Min: "2", Max: "3", Step: "4"}, true},
	} {
		t.Run(test.name, func(t *testing.T) {
			product := *item.Data
			product.Offers = append([]suppliers.Offer(nil), item.Data.Offers...)
			product.Offers[0].Cost, product.Offers[0].Quantity = suppliers.Decimal(test.cost), test.quantity
			if _, writeErr := base.auth.client.ExecContext(ctx, "UPDATE supplier_items SET data=? WHERE id=?", routingPrepareJSON(t, product), item.ID); writeErr != nil {
				t.Fatal(writeErr)
			}
			input.Pricing = &shop.RoutingPricing{MarkupBPS: 1500, OverrideMinor: test.override}
			if test.rejectSave {
				view, saveErr := f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, input)
				var invalid *shop.Invalid
				if !errors.As(saveErr, &invalid) || view.CatalogAmountMinor != "" {
					t.Fatal("invalid reference was accepted or silently repriced", saveErr)
				}
				row, rowErr := base.auth.client.ShopProduct.Get(ctx, f.product.ID)
				if rowErr != nil || row.Version != input.Version {
					t.Fatal("rejected pricing advanced the draft", rowErr)
				}
				return
			}
			view, request := saveRoutingAdoptionContext(ctx, t, f, input)
			if view.CatalogAmountMinor != test.amount || view.CatalogQuantity != string(test.quantity.Min) || view.CatalogHighestCost != test.cost {
				t.Fatal("catalog minimum reference lost quantity or per-unit cost")
			}
			routingReviewVersions(&input, view)
			adopted, adoptErr := f.shop.AdoptRoutingDraft(ctx, base.admin, f.product.ID, request)
			if test.amount == "" {
				if adoptErr == nil {
					t.Fatal("invalid minimum/quantity silently changed")
				}
				return
			}
			if adoptErr != nil || adopted.Definition.Variants[0].UnitAmountMinor != test.amount || adopted.Definition.Supplier.Quantity != test.quantity {
				t.Fatal("display reference lost exact quantity pricing", adoptErr)
			}
			input.Version = adopted.Version
			binding, bindingErr := base.auth.client.SupplierRoutingBinding.Get(ctx, f.product.ID)
			if bindingErr != nil || binding.Data.OverrideMinor != test.override || binding.Data.MarkupBPS != 1500 {
				t.Fatal("adoption rewrote reviewed pricing", bindingErr)
			}
		})
	}
}

func TestSupplierRoutingAdoptionConcurrentVersionFence(t *testing.T) {
	f := nexusCheckoutFixtureConnection(t, false, nil, nil, suppliers.NexusProduction)
	base := f.payment.base
	_, request := saveRoutingAdoption(t, f, routingAdoptInput(t, f))
	var accepted atomic.Int32
	var work sync.WaitGroup
	for range 2 {
		work.Go(func() {
			_, err := f.shop.AdoptRoutingDraft(t.Context(), base.admin, f.product.ID, request)
			if err == nil {
				accepted.Add(1)
			} else if !errors.Is(err, shop.ErrConflict) {
				t.Error(err)
			}
		})
	}
	work.Wait()
	if accepted.Load() != 1 {
		t.Fatal("concurrent stale adoptions committed", accepted.Load())
	}
}

func TestSupplierRoutingAdoptedDraftRequiresAuthoredReview(t *testing.T) {
	f := nexusCheckoutFixtureConnection(t, false, nil, nil, suppliers.NexusProduction)
	ctx := t.Context()
	base := f.payment.base
	_, request := saveRoutingAdoption(t, f, routingAdoptInput(t, f))
	adopted, err := f.shop.AdoptRoutingDraft(ctx, base.admin, f.product.ID, request)
	if err != nil {
		t.Fatal(err)
	}
	before, err := base.auth.client.ShopProductRelease.Query().Count(ctx)
	if err != nil {
		t.Fatal(err)
	}
	var invalid *shop.Invalid
	if _, err = f.shop.Change(ctx, base.admin, f.product.ID, adopted.Version, "publish"); !errors.As(err, &invalid) {
		t.Fatal("unreviewed shared draft was allowed through publication", err)
	}
	row, err := base.auth.client.ShopProduct.Get(ctx, f.product.ID)
	if err != nil || row.CurrentRelease != f.product.CurrentRelease || row.Version != adopted.Version {
		t.Fatal("blocked publication changed current publication", err)
	}
	after, err := base.auth.client.ShopProductRelease.Query().Count(ctx)
	if err != nil || before != after {
		t.Fatal("blocked publication left a release", err)
	}
}

func TestSupplierRoutingAdoptionKeepsLegacyRepricingOutOfPrivateDraft(t *testing.T) {
	f := markupPublication(t, nexusCheckoutFixture(t, false))
	ctx := t.Context()
	base := f.payment.base
	_, request := saveRoutingAdoption(t, f, routingAdoptInput(t, f))
	adopted, err := f.shop.AdoptRoutingDraft(ctx, base.admin, f.product.ID, request)
	if err != nil {
		t.Fatal(err)
	}
	before, err := base.auth.client.ShopProduct.Get(ctx, f.product.ID)
	if err != nil || adopted.Definition.Variants[0].UnitAmountMinor != "116" {
		t.Fatal("baseline draft differs from legacy price", err)
	}
	privateBinding, err := base.auth.client.SupplierRoutingBinding.Get(ctx, f.product.ID)
	if err != nil {
		t.Fatal(err)
	}
	legacyBinding, err := base.auth.client.SupplierBinding.Get(ctx, f.product.ID)
	if err != nil {
		t.Fatal(err)
	}
	supplierQuote(f, "2.00")
	if err = f.shop.PriceSyncHandler()(ctx, priceSyncJob(t, 1761148800, 0)); err != nil {
		t.Fatal(err)
	}
	after, err := base.auth.client.ShopProduct.Get(ctx, f.product.ID)
	if err != nil || after.CurrentRelease == before.CurrentRelease || after.SourcingMode != "shared" || routingPrepareJSON(t, after.Draft) != routingPrepareJSON(t, before.Draft) {
		t.Fatal("legacy repricer replaced shared private draft", err)
	}
	public, err := f.shop.Published(ctx, base.game.Slug, f.product.ID)
	if err != nil || public.Definition.Variants[0].UnitAmountMinor != "230" {
		t.Fatal("legacy public release stopped repricing", err)
	}
	privateAfter, err := base.auth.client.SupplierRoutingBinding.Get(ctx, f.product.ID)
	if err != nil || routingPrepareJSON(t, privateAfter.Data) != routingPrepareJSON(t, privateBinding.Data) {
		t.Fatal("legacy repricer changed reviewed links", err)
	}
	legacyAfter, err := base.auth.client.SupplierBinding.Get(ctx, f.product.ID)
	if err != nil || routingPrepareJSON(t, legacyAfter.Data) != routingPrepareJSON(t, legacyBinding.Data) {
		t.Fatal("legacy repricer changed dormant legacy draft binding", err)
	}
}
