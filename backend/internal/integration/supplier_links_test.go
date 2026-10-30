//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierofferlink"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierprice"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

func routingLinkInput(t *testing.T, f checkoutFixture) shop.RoutingDraftInput {
	t.Helper()
	ctx := t.Context()
	base := f.payment.base
	conn, e := base.auth.client.SupplierConnection.Get(ctx, string(suppliers.NexusProduction))
	if e != nil {
		t.Fatal(e)
	}
	return shop.RoutingDraftInput{Version: f.product.Version, Identity: suppliers.ProductIdentity{GameID: base.game.ID, Edition: "synthetic-edition", Benefit: "diamonds", Units: "86", Region: "synthetic-region", Delivery: "id", Conditions: []string{"Synthetic ordinary top-up; no first-purchase bonus."}}, Fields: []suppliers.Field{{ID: "player_id", Label: "Player ID", Kind: "text", Required: true, Options: []suppliers.Option{}}}, Sources: []shop.RoutingSourceReview{{Connection: suppliers.NexusProduction, ConnectionVersion: conn.Version, ImportID: conn.CurrentImport, ProductID: f.preparation.ProductID, OfferID: f.preparation.OfferID, Inputs: []suppliers.InputMapping{{FieldID: "player_id", ProviderFieldID: "player_id"}}}}}
}

func routingFazerSource(t *testing.T, f *orderFixture) shop.RoutingSourceReview {
	t.Helper()
	ctx := t.Context()
	id := "synthetic-offer"
	products, e := fazercards.NormalizeTopUps(fazercards.TopUpOffers{Category: fazercards.Category{ID: "synthetic-category", Name: "Synthetic direct top-ups", Note: "Synthetic ordinary top-up; no first-purchase bonus."}, Kind: fazercards.TopUp, Offers: []fazercards.TopUpOffer{{ID: &id, Name: "Synthetic 86 diamonds", Cost: "3.25"}}, Fields: []json.RawMessage{json.RawMessage(`{"key":"player_id","label":"Player ID","type":"text"}`)}})
	if e != nil || len(products) != 1 {
		t.Fatal("synthetic normalization", e)
	}
	product := products[0]
	merchant := strings.Repeat("a", 64)
	runID := uuid.NewString()
	if _, e = f.auth.client.SupplierConnection.Create().SetID(string(suppliers.FazerProduction)).SetMerchantID(merchant).SetCurrentImport(runID).Save(ctx); e != nil {
		t.Fatal(e)
	}
	if _, e = f.auth.client.SupplierImport.Create().SetID(runID).SetConnectionID(string(suppliers.FazerProduction)).SetMerchantID(merchant).SetCreatedBy(f.admin.User.ID).SetAuthVersion(f.admin.User.AuthVersion).SetState("complete").SetProductCount(1).SetOfferCount(1).Save(ctx); e != nil {
		t.Fatal(e)
	}
	if _, e = f.auth.client.SupplierItem.Create().SetImportID(runID).SetConnectionID(string(suppliers.FazerProduction)).SetProductID(product.ID).SetGameID(product.GameID).SetCategoryID(product.CategoryID).SetTitle(product.Name).SetData(&product).Save(ctx); e != nil {
		t.Fatal(e)
	}
	return shop.RoutingSourceReview{Connection: suppliers.FazerProduction, ConnectionVersion: 1, ImportID: runID, ProductID: product.ID, OfferID: id, ReviewedFields: []suppliers.Field{{ID: "player_id", Label: "Player ID", Kind: "text", Required: true, Options: []suppliers.Option{}}}, Inputs: []suppliers.InputMapping{{FieldID: "player_id", ProviderFieldID: "player_id"}}}
}

// oneSupplierOfferRefused reports the owner's one-offer rule (30 October 2026).
func oneSupplierOfferRefused(e error) bool {
	var invalid *shop.Invalid
	if !errors.As(e, &invalid) {
		return false
	}
	for _, issue := range invalid.Issues {
		if issue.Path == "routing.sources" && strings.Contains(issue.Message, "one supplier offer") {
			return true
		}
	}
	return false
}

func routingReviewVersions(input *shop.RoutingDraftInput, out shop.RoutingDraftView) {
	input.Version = out.Version
	for i := range input.Sources {
		for _, candidate := range out.Definition.Candidates {
			binding := candidate.Mapping.Binding
			if input.Sources[i].Connection == binding.Connection && input.Sources[i].ProductID == binding.Product.ID && input.Sources[i].OfferID == binding.OfferID {
				input.Sources[i].LinkID, input.Sources[i].LinkVersion = candidate.LinkID, candidate.Revision
			}
		}
	}
}

func TestSupplierReviewedLinksPreserveLiveHistoryAndHighestCost(t *testing.T) {
	f := nexusCheckoutFixtureConnection(t, false, nil, nil, suppliers.NexusProduction)
	base := f.payment.base
	ctx := t.Context()
	input := routingLinkInput(t, f)
	input.Pricing = &shop.RoutingPricing{MarkupBPS: 1500}
	before, e := base.auth.client.ShopProduct.Get(ctx, f.product.ID)
	if e != nil {
		t.Fatal(e)
	}
	oldDraft, e := json.Marshal(before.Draft)
	if e != nil {
		t.Fatal(e)
	}
	oldBinding, e := base.auth.client.SupplierBinding.Get(ctx, f.product.ID)
	if e != nil {
		t.Fatal(e)
	}
	oldEvidence, e := json.Marshal(oldBinding.Data)
	if e != nil {
		t.Fatal(e)
	}
	// One product sells one supplier offer: an equivalent second offer is
	// refused and nothing is linked or advanced.
	both := input
	both.Sources = append(append([]shop.RoutingSourceReview{}, input.Sources...), routingFazerSource(t, base))
	if _, e = f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, both); !oneSupplierOfferRefused(e) {
		t.Fatal("second supplier offer accepted", e)
	}
	if count, countErr := base.auth.client.SupplierOfferRevision.Query().Count(ctx); countErr != nil || count != 0 {
		t.Fatal("refused review left revisions", countErr)
	}
	if row, rowErr := base.auth.client.ShopProduct.Get(ctx, f.product.ID); rowErr != nil || row.Version != before.Version {
		t.Fatal("refused review advanced the product", rowErr)
	}
	out, e := f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, input)
	if e != nil {
		t.Fatal(e)
	}
	// 1.005 × 1.15 = 1.15575, half-up to 116 cents.
	if !out.Saved || len(out.Definition.Candidates) != 1 || out.CatalogHighestCost != "1.005" || out.CatalogAmountMinor != "116" {
		t.Fatal("catalog reference incorrect", out.CatalogAmountMinor, e)
	}
	after, e := base.auth.client.ShopProduct.Get(ctx, f.product.ID)
	if e != nil {
		t.Fatal(e)
	}
	newDraft, e := json.Marshal(after.Draft)
	if e != nil {
		t.Fatal(e)
	}
	if string(oldDraft) != string(newDraft) || after.SourcingMode != "legacy" || after.CurrentRelease != before.CurrentRelease || after.State != before.State || after.Version != before.Version+1 {
		t.Fatal("private review altered live or authored draft")
	}
	binding, e := base.auth.client.SupplierBinding.Get(ctx, f.product.ID)
	if e != nil {
		t.Fatal(e)
	}
	newEvidence, e := json.Marshal(binding.Data)
	if e != nil || string(newEvidence) != string(oldEvidence) {
		t.Fatal("legacy evidence replaced", e)
	}
	if count, countErr := base.auth.client.SupplierOfferRevision.Query().Count(ctx); countErr != nil || count != 1 {
		t.Fatal("review revisions missing", countErr)
	}
	if count, countErr := base.auth.client.SupplierRoutingPlan.Query().Count(ctx); countErr != nil || count != 0 {
		t.Fatal("review created purchase obligation", countErr)
	}
	if _, e = f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, input); !errors.Is(e, shop.ErrConflict) {
		t.Fatal("stale review overwritten", e)
	}
	loaded, e := f.shop.RoutingDraft(ctx, base.admin, f.product.ID)
	if e != nil || loaded.Version != out.Version || !loaded.Saved {
		t.Fatal("saved review missing", e)
	}
}

func TestSupplierReviewedLinksAuthorityAndTrustedImport(t *testing.T) {
	f := nexusCheckoutFixtureConnection(t, false, nil, nil, suppliers.NexusProduction)
	base := f.payment.base
	ctx := t.Context()
	input := routingLinkInput(t, f)
	for _, p := range []*identity.Principal{nil, base.buyer, {User: base.admin.User, Session: base.buyer.Session}} {
		if _, e := f.shop.SaveRoutingDraft(ctx, p, f.product.ID, input); e == nil {
			t.Fatal("unauthorized mapping saved")
		}
		if _, e := f.shop.RoutingDraft(ctx, p, f.product.ID); e == nil {
			t.Fatal("private mapping exposed")
		}
	}
	bad := input
	bad.Identity.GameID = uuid.NewString()
	if _, e := f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, bad); e == nil {
		t.Fatal("cross-game mapping accepted")
	}
	bad = input
	bad.Sources = append([]shop.RoutingSourceReview{}, input.Sources...)
	bad.Sources[0].ConnectionVersion++
	if _, e := f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, bad); e == nil {
		t.Fatal("stale source accepted")
	}
	bad = input
	bad.Sources = append(append([]shop.RoutingSourceReview{}, input.Sources...), input.Sources[0])
	if _, e := f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, bad); e == nil {
		t.Fatal("duplicate source accepted")
	}
	if _, e := base.auth.client.SupplierImport.UpdateOneID(input.Sources[0].ImportID).SetState("loading").Save(ctx); e != nil {
		t.Fatal(e)
	}
	if _, e := f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, input); e == nil {
		t.Fatal("partial import approved")
	}
	if _, e := base.auth.client.SupplierImport.UpdateOneID(input.Sources[0].ImportID).SetState("complete").Save(ctx); e != nil {
		t.Fatal(e)
	}
	old := time.Unix(base.auth.clock.Load(), 0).Add(-identity.RecentTTL - time.Minute)
	if _, e := base.auth.client.AuthSession.UpdateOneID(base.admin.Session.ID).SetAuthenticatedAt(old).SetMfaVerifiedAt(old).Save(ctx); e != nil {
		t.Fatal(e)
	}
	if _, e := f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, input); !errors.Is(e, identity.ErrRecent) {
		t.Fatal("recent verification not required", e)
	}
	if count, countErr := base.auth.client.SupplierOfferLink.Query().Count(ctx); countErr != nil || count != 0 {
		t.Fatal("rejected review left mappings", countErr)
	}
}

func TestSupplierReviewedLinksInputSemanticsPriceAndIdentityFences(t *testing.T) {
	f := nexusCheckoutFixtureConnection(t, false, nil, nil, suppliers.NexusProduction)
	base := f.payment.base
	ctx := t.Context()
	input := routingLinkInput(t, f)
	fz := routingFazerSource(t, base)
	// A new provider cannot silently replace the existing legacy source.
	input.Sources = []shop.RoutingSourceReview{fz}
	if _, e := f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, input); e == nil {
		t.Fatal("legacy source silently replaced")
	}
	// Nor can it be linked beside it: one product sells one supplier offer.
	input = routingLinkInput(t, f)
	both := input
	both.Sources = append(append([]shop.RoutingSourceReview{}, input.Sources...), fz)
	if _, e := f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, both); !oneSupplierOfferRefused(e) {
		t.Fatal("second supplier offer accepted", e)
	}
	if count, countErr := base.auth.client.SupplierOfferLink.Query().Count(ctx); countErr != nil || count != 0 {
		t.Fatal("refused review left links", countErr)
	}
	other, e := f.shop.Create(ctx, base.admin, base.game.ID, shopDefinition())
	if e != nil {
		t.Fatal(e)
	}
	// The FazerCards offer alone (on a manual product) still needs its exact
	// reviewed input requirements.
	solo := routingLinkInput(t, f)
	solo.Version = other.Version
	solo.Sources = []shop.RoutingSourceReview{fz}
	bad := solo
	bad.Sources = []shop.RoutingSourceReview{fz}
	bad.Sources[0].ReviewedFields = append([]suppliers.Field{}, fz.ReviewedFields...)
	bad.Sources[0].ReviewedFields[0].Required = false
	if _, e = f.shop.SaveRoutingDraft(ctx, base.admin, other.ID, bad); e == nil {
		t.Fatal("missing required metadata weakened")
	}
	// 1.00 is below the 1.005 source cost.
	bad = input
	bad.Pricing = &shop.RoutingPricing{MarkupBPS: 1500, OverrideMinor: "100"}
	if _, e = f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, bad); e == nil {
		t.Fatal("override below source cost accepted")
	}
	input.Pricing = &shop.RoutingPricing{MarkupBPS: 1500}
	out, e := f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, input)
	if e != nil {
		t.Fatal(e)
	}
	routingReviewVersions(&input, out)
	bad = input
	bad.Identity.Conditions = []string{"Different bonus eligibility"}
	if _, e = f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, bad); e == nil {
		t.Fatal("frozen identity changed")
	}
	first := out.Definition.Candidates[0]
	// Source removal/re-add needed a second offer; with one offer per product
	// the only source cannot be removed and stays enabled.
	bad = input
	bad.Sources = []shop.RoutingSourceReview{}
	if _, e = f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, bad); !errors.Is(e, shop.ErrInvalid) {
		t.Fatal("only source removed", e)
	}
	link, e := base.auth.client.SupplierOfferLink.Get(ctx, first.LinkID)
	if e != nil || !link.Enabled || link.Version != first.Revision {
		t.Fatal("refused removal changed the link", e)
	}
	// A source privately linked to one shop product cannot be linked to another.
	if _, e = f.shop.SaveRoutingDraft(ctx, base.admin, other.ID, solo); e != nil {
		t.Fatal("single FazerCards offer rejected", e)
	}
	third, e := f.shop.Create(ctx, base.admin, base.game.ID, shopDefinition())
	if e != nil {
		t.Fatal(e)
	}
	bad = solo
	bad.Version = third.Version
	if _, e = f.shop.SaveRoutingDraft(ctx, base.admin, third.ID, bad); !errors.Is(e, shop.ErrConflict) {
		t.Fatal("same source linked to another shop", e)
	}
	if count, countErr := base.auth.client.SupplierOfferLink.Query().Where(supplierofferlink.ShopProductIDEQ(third.ID)).Count(ctx); countErr != nil || count != 0 {
		t.Fatal("conflict left partial link", countErr)
	}
	// Re-reviewing advances the link version and appends a revision; the old
	// version is then stale.
	resaved, e := f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, input)
	if e != nil {
		t.Fatal("source could not be re-reviewed", e)
	}
	restored, e := base.auth.client.SupplierOfferLink.Get(ctx, first.LinkID)
	if e != nil || !restored.Enabled || restored.Version != first.Revision+1 || len(resaved.Definition.Candidates) != 1 {
		t.Fatal("re-review did not preserve immutable revision progression", e)
	}
	routingReviewVersions(&input, resaved)
	input.Sources[0].LinkVersion = first.Revision
	if _, e = f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, input); !errors.Is(e, shop.ErrConflict) {
		t.Fatal("stale link version accepted", e)
	}
	// Nexus review, FazerCards on the manual product, Nexus re-review.
	if count, countErr := base.auth.client.SupplierOfferRevision.Query().Count(ctx); countErr != nil || count != 3 {
		t.Fatal("re-review rewrote or dropped old reviews", countErr)
	}
}

func TestSupplierReviewedLinksFenceLaterLegacyPreparation(t *testing.T) {
	f := nexusCheckoutFixtureConnection(t, false, nil, nil, suppliers.NexusProduction)
	base := f.payment.base
	ctx := t.Context()
	input := routingLinkInput(t, f)
	product := f.provider.quote.Product
	product.ID += "-unlinked"
	if _, e := base.auth.client.SupplierItem.Create().SetImportID(input.Sources[0].ImportID).SetConnectionID(string(suppliers.NexusProduction)).SetProductID(product.ID).SetGameID(product.GameID).SetCategoryID(product.CategoryID).SetTitle(product.Name).SetData(&product).Save(ctx); e != nil {
		t.Fatal(e)
	}
	price, e := f.library.SetPrice(ctx, base.admin, suppliers.NexusProduction, product.ID, f.preparation.OfferID, supply.PriceInput{ImportID: input.Sources[0].ImportID, GameID: base.game.ID, Region: "Test region", DeliveryMethod: "id"})
	if e != nil {
		t.Fatal(e)
	}
	manual, e := f.shop.Create(ctx, base.admin, base.game.ID, shopDefinition())
	if e != nil {
		t.Fatal(e)
	}
	input.Version = manual.Version
	input.Sources[0].ProductID = product.ID
	if _, e = f.shop.SaveRoutingDraft(ctx, base.admin, manual.ID, input); e != nil {
		t.Fatal(e)
	}
	before, e := base.auth.client.ShopProduct.Query().Count(ctx)
	if e != nil {
		t.Fatal(e)
	}
	prepare := shop.SupplierPreparation{Connection: suppliers.NexusProduction, ImportID: input.Sources[0].ImportID, ProductID: product.ID, OfferID: f.preparation.OfferID, PriceVersion: price.Version, ConnectionVersion: input.Sources[0].ConnectionVersion}
	if _, e = f.shop.PrepareSupplier(ctx, base.admin, prepare); !errors.Is(e, shop.ErrConflict) {
		t.Fatal("legacy path stole privately linked source", e)
	}
	if after, countErr := base.auth.client.ShopProduct.Query().Count(ctx); countErr != nil || after != before {
		t.Fatal("blocked legacy preparation created a product", countErr)
	}
	stored, e := base.auth.client.SupplierPrice.Query().Where(supplierprice.ConnectionIDEQ(string(suppliers.NexusProduction)), supplierprice.ProductIDEQ(product.ID), supplierprice.OfferIDEQ(f.preparation.OfferID)).Only(ctx)
	if e != nil || stored.ShopProductID != nil {
		t.Fatal("blocked legacy preparation claimed price ownership", e)
	}
}

func TestSupplierReviewedLinksConcurrentReviewAndOwner(t *testing.T) {
	f := nexusCheckoutFixtureConnection(t, false, nil, nil, suppliers.NexusProduction)
	base := f.payment.base
	ctx := t.Context()
	input := routingLinkInput(t, f)
	var accepted atomic.Int32
	var wait sync.WaitGroup
	for range 2 {
		wait.Go(func() {
			_, e := f.shop.SaveRoutingDraft(ctx, base.admin, f.product.ID, input)
			if e == nil {
				accepted.Add(1)
			} else if !errors.Is(e, shop.ErrConflict) {
				t.Error(e)
			}
		})
	}
	wait.Wait()
	if accepted.Load() != 1 {
		t.Fatal("parallel stale reviews committed", accepted.Load())
	}
	out, e := f.shop.RoutingDraft(ctx, base.admin, f.product.ID)
	if e != nil {
		t.Fatal(e)
	}
	routingReviewVersions(&input, out)
	if _, e = base.auth.client.User.UpdateOneID(base.admin.User.ID).SetRole(identity.RoleOwner).Save(ctx); e != nil {
		t.Fatal(e)
	}
	owner := base.auth.principalFromSession(t, base.admin)
	input.Pricing = &shop.RoutingPricing{MarkupBPS: 2000}
	if _, e = f.shop.SaveRoutingDraft(ctx, owner, f.product.ID, input); e != nil {
		t.Fatal("owner cannot review", e)
	}
}
