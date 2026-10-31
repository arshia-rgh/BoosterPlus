//go:build integration

package integration

import (
	"context"
	"encoding/json"
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

func routingPriceJob(t *testing.T, window int64, batch int) jobs.Job {
	t.Helper()
	raw, err := json.Marshal(map[string]any{"window": window, "batch": batch})
	if err != nil {
		t.Fatal(err)
	}
	return jobs.Job{Payload: raw}
}

func newRoutingPriceFixture(t *testing.T) *routingQuoteFixture {
	t.Helper()
	f := newRoutingPublicFixture(t)
	// The generic public fixture preserves legacy 1–24 hour delivery terms.
	// Automatic revisions must satisfy current instant-ID publication rules.
	f.public.Policy.DeliveryMinHours, f.public.Policy.DeliveryMaxHours = 0, 0
	f.persistDefinition(t)
	return f
}

func (f *routingQuoteFixture) priceRun(t *testing.T) {
	t.Helper()
	f.base.auth.clock.Add(1)
	if err := f.store.RoutingPriceSyncHandler()(t.Context(), routingPriceJob(t, f.base.now().Unix(), 0)); err != nil {
		t.Fatal(err)
	}
}

func (f *routingQuoteFixture) setRoutingCost(cost suppliers.Decimal) {
	key := f.provider.quote.Product.ID + "/" + f.provider.quote.Offer.ID
	quote := f.reader.quotes[key]
	quote.Offer.Cost = cost
	f.reader.quotes[key] = quote
}

func (f *routingQuoteFixture) currentRouting(t *testing.T) (*ent.ShopProduct, *ent.SupplierRoutingBinding) {
	t.Helper()
	row, err := f.base.auth.client.ShopProduct.Get(t.Context(), f.purchase.ShopProductID)
	if err != nil {
		t.Fatal(err)
	}
	binding, err := f.base.auth.client.SupplierRoutingBinding.Get(t.Context(), row.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	return row, binding
}

func TestSupplierRoutingPriceNewEvidencePreservesPrivateAndAcceptedHistory(t *testing.T) {
	f := newRoutingPriceFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	f.definition.OverrideMinor = ""
	f.public.Variants[0].UnitAmountMinor = "230"
	f.persistDefinition(t)
	quote := f.acceptedQuote(t, "1")
	accepted, err := f.store.ReserveRouting(ctx, f.base.buyer, f.base.game.Slug, f.purchase.ShopProductID, routingQuoteAcceptance(f, quote))
	if err != nil {
		t.Fatal(err)
	}
	orderBefore, err := client.Order.Get(ctx, accepted.OrderID)
	if err != nil {
		t.Fatal(err)
	}
	contractBefore, err := client.OrderContract.Get(ctx, orderBefore.CurrentContract)
	if err != nil {
		t.Fatal(err)
	}
	before, _ := f.currentRouting(t)
	oldRelease, err := client.ShopProductRelease.Get(ctx, before.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	f.setRoutingCost("2.001")
	f.priceRun(t)
	first, binding := f.currentRouting(t)
	if first.CurrentRelease == before.CurrentRelease {
		t.Fatal("fresh cost evidence did not create a publication revision")
	}
	if first.Version != before.Version+1 {
		t.Fatal("aggregate refresh did not advance the product version once", before.Version, first.Version)
	}
	if routingPrepareJSON(t, first.Draft) != routingPrepareJSON(t, before.Draft) {
		t.Fatal("aggregate refresh changed the private draft")
	}
	comparison, err := suppliers.PublicationComparison(*binding.Data)
	if err != nil || comparison.HighestCost != "2.001" || len(comparison.Eligible) != 1 || comparison.Excluded[0].State != suppliers.ObservationPaused {
		t.Fatal("disabled source affected refreshed evidence", err)
	}
	floor := discounts.RoutingSupplierFloor(binding)
	if floor.Unreadable || floor.Minor != 201 {
		t.Fatal("floor failed to retain sub-cent cost", floor)
	}
	// A cost change with identical rounded retail still gets immutable evidence.
	f.setRoutingCost("2.002")
	f.priceRun(t)
	second, _ := f.currentRouting(t)
	if second.CurrentRelease == first.CurrentRelease {
		t.Fatal("same-rounded retail discarded new cost")
	}
	// An identical read refreshes freshness without needless release churn.
	f.priceRun(t)
	third, _ := f.currentRouting(t)
	if third.CurrentRelease != second.CurrentRelease || third.Version != second.Version {
		t.Fatal("unchanged evidence created a release")
	}
	oldAfter, err := client.ShopProductRelease.Get(ctx, oldRelease.ID)
	if err != nil || routingPrepareJSON(t, oldAfter.Data) != routingPrepareJSON(t, oldRelease.Data) {
		t.Fatal("historic release changed", err)
	}
	orderAfter, err := client.Order.Get(ctx, accepted.OrderID)
	if err != nil || routingPrepareJSON(t, orderAfter.ShopSnapshot) != routingPrepareJSON(t, orderBefore.ShopSnapshot) {
		t.Fatal("accepted order changed", err)
	}
	contractAfter, err := client.OrderContract.Get(ctx, orderBefore.CurrentContract)
	if err != nil || routingPrepareJSON(t, contractAfter.Data) != routingPrepareJSON(t, contractBefore.Data) {
		t.Fatal("accepted commercial terms changed", err)
	}
	if f.provider.calls.Load() != 0 || f.fazer.calls.Load() != 0 || f.fazerReads.Load() != 0 {
		t.Fatal("repricer purchased or contacted disabled Fazer")
	}
}

func routingQuoteAcceptance(f *routingQuoteFixture, quote shop.SupplierQuoteView) shop.SupplierAcceptance {
	return shop.SupplierAcceptance{RequestKey: uuid.NewString(), QuoteID: quote.ID, ExpectedAmount: quote.AmountMinor, TermsVersion: f.base.auth.cfg.TermsVersion, AcceptTerms: true, Recipient: map[string]string{"player": "synthetic-private-player"}}
}

func TestSupplierRoutingPricePreservesOpenQuoteBeforeAndDuringReads(t *testing.T) {
	f := newRoutingPriceFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	f.definition.OverrideMinor = ""
	f.public.Variants[0].UnitAmountMinor = "230"
	f.persistDefinition(t)
	before, _ := f.currentRouting(t)
	quote := f.acceptedQuote(t, "1")
	reads := f.reader.reads.Load()
	f.setRoutingCost("3")
	f.priceRun(t)
	after, _ := f.currentRouting(t)
	if after.CurrentRelease != before.CurrentRelease || f.reader.reads.Load() != reads {
		t.Fatal("open quote was overwritten or caused a supplier read")
	}
	if _, err := f.store.ReserveRouting(ctx, f.base.buyer, f.base.game.Slug, f.purchase.ShopProductID, routingQuoteAcceptance(f, quote)); err != nil {
		t.Fatal("deferred price invalidated an accepted quote", err)
	}
	// A new quote inserted while the GET is in progress must also fence commit.
	var gapErr error
	f.reader.before = func() {
		_, gapErr = client.SupplierRoutingQuote.Create().SetUserID(f.base.other.User.ID).SetShopProductID(f.purchase.ShopProductID).SetReleaseID(before.CurrentRelease).SetData(&f.snapshot).SetExpiresAt(f.base.now().Add(time.Minute)).Save(ctx)
	}
	f.priceRun(t)
	f.reader.before = nil
	after, _ = f.currentRouting(t)
	if gapErr != nil || after.CurrentRelease != before.CurrentRelease {
		t.Fatal("quote created during GET lost its release", gapErr)
	}
	f.base.auth.clock.Add(61)
	reads = f.reader.reads.Load()
	f.priceRun(t)
	after, _ = f.currentRouting(t)
	if f.reader.reads.Load() != reads+1 {
		t.Fatal("expired quote still suppressed the supplier read")
	}
	if after.CurrentRelease == before.CurrentRelease {
		t.Fatal("fresh cost evidence after quote expiry did not create a publication revision")
	}
}

func TestSupplierRoutingPriceFixedOverrideHoldRecoveryAndAcknowledgement(t *testing.T) {
	f := newRoutingPriceFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	f.priceRun(t)
	f.setRoutingCost("4")
	f.priceRun(t)
	row, binding := f.currentRouting(t)
	review, err := client.SupplierPriceReview.Get(ctx, row.ID)
	if err != nil || review.Status != "override_changed" || review.Attention != "open" || review.SellingMinor != "1234" || review.Automation.Hold != "" {
		t.Fatal("fixed price changed or lost attention", review, err)
	}
	if _, err = f.store.AcknowledgePrice(ctx, f.base.admin, row.ID, review.Version); err != nil {
		t.Fatal(err)
	}
	f.priceRun(t)
	review, err = client.SupplierPriceReview.Get(ctx, row.ID)
	if err != nil || review.Status != "current" || review.Attention != "" {
		t.Fatal("acknowledged baseline reopened without a change", err)
	}
	if _, err = client.ShopProduct.UpdateOne(row).SetState("paused").Save(ctx); err != nil {
		t.Fatal(err)
	}
	f.setRoutingCost("13")
	f.priceRun(t)
	row, _ = f.currentRouting(t)
	review, err = client.SupplierPriceReview.Get(ctx, row.ID)
	if err != nil || row.State != "paused" || review.Automation.Hold != "needs_refresh" || review.SellingMinor != "1234" {
		t.Fatal("above-cost fixed product sold, repriced or staff pause overridden", err)
	}
	if _, err = f.store.AcknowledgePrice(ctx, f.base.admin, row.ID, review.Version); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("acknowledgement bypassed cost hold", err)
	}
	f.setRoutingCost("4")
	f.priceRun(t)
	row, _ = f.currentRouting(t)
	review, err = client.SupplierPriceReview.Get(ctx, row.ID)
	if err != nil || row.State != "paused" || review.Automation.Hold != "" {
		t.Fatal("fresh safe recovery changed staff lifecycle", err)
	}
	old, err := client.SupplierRoutingBinding.Get(ctx, binding.ID)
	if err != nil || routingPrepareJSON(t, old.Data) != routingPrepareJSON(t, binding.Data) {
		t.Fatal("fixed price history overwritten", err)
	}
}

func TestSupplierRoutingPricePauseRaceAndOverlappingLease(t *testing.T) {
	f := newRoutingPriceFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	before, _ := f.currentRouting(t)
	var mutationErr error
	f.reader.before = func() {
		_, mutationErr = client.SupplierConnection.UpdateOneID(string(suppliers.NexusProduction)).SetPurchasesEnabled(false).Save(ctx)
	}
	f.priceRun(t)
	f.reader.before = nil
	after, _ := f.currentRouting(t)
	if mutationErr != nil || after.CurrentRelease != before.CurrentRelease {
		t.Fatal("permission race committed stale evidence", mutationErr)
	}
	if _, err := client.SupplierConnection.UpdateOneID(string(suppliers.NexusProduction)).SetPurchasesEnabled(true).Save(ctx); err != nil {
		t.Fatal(err)
	}
	entered, release := make(chan struct{}), make(chan struct{})
	var once sync.Once
	f.reader.before = func() { once.Do(func() { close(entered) }); <-release }
	job := routingPriceJob(t, f.base.now().Add(time.Second).Unix(), 0)
	result := make(chan error, 1)
	go func() { result <- f.store.RoutingPriceSyncHandler()(ctx, job) }()
	select {
	case <-entered:
	case <-ctx.Done():
		t.Fatal(ctx.Err())
	}
	secondErr := f.store.RoutingPriceSyncHandler()(ctx, job)
	close(release)
	firstErr := <-result
	f.reader.before = nil
	if firstErr != nil || !errors.Is(secondErr, shop.ErrConflict) {
		t.Fatal("overlapping job lease did not fence supplier reads", firstErr, secondErr)
	}
	if f.provider.calls.Load() != 0 || f.fazerReads.Load() != 0 {
		t.Fatal("read-only job contacted unavailable supplier or purchased")
	}
}

func TestSupplierRoutingPriceUnknownEvidenceHoldsWithoutInventingCost(t *testing.T) {
	f := newRoutingPriceFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	f.definition.OverrideMinor = ""
	f.public.Variants[0].UnitAmountMinor = "230"
	f.persistDefinition(t)
	f.priceRun(t)
	// An invalid quote shape is inconclusive; it cannot become zero cost.
	key := f.provider.quote.Product.ID + "/" + f.provider.quote.Offer.ID
	quote := f.reader.quotes[key]
	quote.MerchantID = "999"
	f.reader.quotes[key] = quote
	f.priceRun(t)
	row, binding := f.currentRouting(t)
	review, err := client.SupplierPriceReview.Get(ctx, row.ID)
	if err != nil || review.Status != "check_failed" || review.Automation.Hold != "availability_pending" || review.SellingMinor != "230" || review.SupplierTotal != "" {
		t.Fatal("unknown evidence invented a price or availability", review, err)
	}
	comparison, err := suppliers.PublicationComparison(*binding.Data)
	if !errors.Is(err, suppliers.ErrNoEligibleOffer) || len(comparison.Eligible) != 0 {
		t.Fatal("unknown evidence eligible", err)
	}
	public, err := f.store.Published(ctx, f.base.game.Slug, row.ID)
	if err != nil || public.SupplierAvailable || public.Definition.Variants[0].UnitAmountMinor != "230" {
		t.Fatal("unknown source advertised available or lost last price", err)
	}
	if _, err = f.store.QuoteRouting(ctx, f.base.buyer, f.base.game.Slug, row.ID, row.CurrentRelease, "1"); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("availability hold accepted new checkout", err)
	}
	quote.MerchantID = "101"
	f.reader.quotes[key] = quote
	f.priceRun(t)
	row, _ = f.currentRouting(t)
	public, err = f.store.Published(ctx, f.base.game.Slug, row.ID)
	if err != nil || !public.SupplierAvailable {
		t.Fatal("fresh eligibility did not clear automated hold", err)
	}
	if f.provider.calls.Load() != 0 {
		t.Fatal("recovery purchased")
	}
}

func TestSupplierRoutingPriceTemporaryReadFailureKeepsLastGoodState(t *testing.T) {
	f := newRoutingPriceFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	f.definition.OverrideMinor = ""
	f.public.Variants[0].UnitAmountMinor = "230"
	f.persistDefinition(t)
	f.priceRun(t)
	good, _ := f.currentRouting(t)
	review, err := client.SupplierPriceReview.Get(ctx, good.ID)
	if err != nil || review.Automation == nil || review.Automation.Hold != "" || review.Status != "current" && review.Status != "repriced" {
		t.Fatal("first check was not good", review, err)
	}
	// A failed read shortly after a good check changes nothing: no hold, no
	// new release and no new review version.
	f.reader.fail = fazercards.ErrUnavailable
	f.priceRun(t)
	row, _ := f.currentRouting(t)
	kept, err := client.SupplierPriceReview.Get(ctx, row.ID)
	if err != nil || row.CurrentRelease != good.CurrentRelease || row.Version != good.Version || kept.Version != review.Version || kept.Automation.Hold != "" {
		t.Fatal("temporary read failure changed the product", kept, err)
	}
	public, err := f.store.Published(ctx, f.base.game.Slug, row.ID)
	if err != nil || !public.SupplierAvailable {
		t.Fatal("temporary read failure hid the product", err)
	}
	// After the grace period the normal check-failed hold applies.
	f.base.auth.clock.Add(int64(2 * time.Hour / time.Second))
	f.priceRun(t)
	row, _ = f.currentRouting(t)
	held, err := client.SupplierPriceReview.Get(ctx, row.ID)
	if err != nil || held.Status != "check_failed" || held.Automation.Hold != "availability_pending" || held.SellingMinor != "230" {
		t.Fatal("a long failure did not hold the product", held, err)
	}
	f.reader.fail = nil
	f.priceRun(t)
	row, _ = f.currentRouting(t)
	if public, err = f.store.Published(ctx, f.base.game.Slug, row.ID); err != nil || !public.SupplierAvailable {
		t.Fatal("a good check did not clear the hold", err)
	}
	if f.provider.calls.Load() != 0 {
		t.Fatal("price check purchased")
	}
}

func TestSupplierRoutingPriceStableProductKeepsGraceFromLastGoodCheck(t *testing.T) {
	f := newRoutingPriceFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	f.definition.OverrideMinor = ""
	f.public.Variants[0].UnitAmountMinor = "230"
	f.persistDefinition(t)
	f.priceRun(t)
	// Good, unchanged checks for three hours write no new release.
	published, _ := f.currentRouting(t)
	for range 12 {
		f.base.auth.clock.Add(int64(15 * time.Minute / time.Second))
		f.priceRun(t)
	}
	good, _ := f.currentRouting(t)
	if good.CurrentRelease != published.CurrentRelease {
		t.Fatal("unchanged checks created a release")
	}
	review, err := client.SupplierPriceReview.Get(ctx, good.ID)
	if err != nil || review.Automation == nil || review.Automation.Hold != "" {
		t.Fatal("stable product was not good", review, err)
	}
	f.reader.fail = fazercards.ErrRateLimited
	f.priceRun(t)
	row, _ := f.currentRouting(t)
	kept, err := client.SupplierPriceReview.Get(ctx, row.ID)
	if err != nil || row.CurrentRelease != good.CurrentRelease || kept.Version != review.Version || kept.Automation.Hold != "" {
		t.Fatal("a stable product lost its grace because its release is old", kept, err)
	}
}

func TestSupplierRoutingPriceHighestEligibleSourceAndPublicationRulesHold(t *testing.T) {
	f := newRoutingPriceFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	f.definition.OverrideMinor = ""
	f.public.Variants[0].UnitAmountMinor = "230"
	second := f.definition.Candidates[0]
	second.LinkID, second.Revision, second.Preference = uuid.NewString(), 1, 2
	second.Mapping.Binding.Product = f.provider.quote.Product
	second.Mapping.Binding.Product.ID = "synthetic-price-second"
	second.Mapping.Binding.Product.Offers = append([]suppliers.Offer(nil), f.provider.quote.Product.Offers...)
	second.Mapping.Binding.Product.Offers[0].Cost = "5"
	f.definition.Candidates = append(f.definition.Candidates, second)
	quote := f.provider.quote
	quote.Product, quote.Offer = second.Mapping.Binding.Product, second.Mapping.Binding.Product.Offers[0]
	f.reader.quotes[quote.Product.ID+"/"+quote.Offer.ID] = quote
	f.persistDefinition(t)
	f.priceRun(t)
	row, binding := f.currentRouting(t)
	comparison, err := suppliers.PublicationComparison(*binding.Data)
	if err != nil || comparison.HighestCost != "5" || len(comparison.Eligible) != 2 {
		t.Fatal("retail did not use highest eligible source", comparison, err)
	}
	public, err := f.store.Published(ctx, f.base.game.Slug, row.ID)
	if err != nil || public.Definition.Variants[0].UnitAmountMinor != "575" {
		t.Fatal("highest eligible cost markup missing", err)
	}
	// Complete current-publication validation still applies to an automatic
	// revision. Isolated malformed authored terms must create a hold, not stall
	// every later product in the run or overwrite the approved publication.
	if _, err = client.ExecContext(ctx, "UPDATE shop_product_releases SET data=JSON_SET(data,'$.reviewed',FALSE) WHERE id=?", row.CurrentRelease); err != nil {
		t.Fatal(err)
	}
	f.setRoutingCost("6")
	f.priceRun(t)
	after, _ := f.currentRouting(t)
	review, err := client.SupplierPriceReview.Get(ctx, row.ID)
	if err != nil || after.CurrentRelease != row.CurrentRelease || review.Automation.Hold != "needs_refresh" || review.Attention != "open" || review.SellingMinor != "575" {
		t.Fatal("publication rules failed without preserving price and hold", err)
	}
}

type routingPriceRaceProvider struct {
	*purchaseProvider
	reads   atomic.Int32
	entered chan struct{}
	release chan struct{}
}

func (p *routingPriceRaceProvider) QuoteOffer(ctx context.Context, _ suppliers.Product, _ string, _ suppliers.Decimal) (suppliers.Quote, error) {
	quote := p.quote
	if p.reads.Add(1) == 1 {
		// The older GET captured this price before a newer unchanged response.
		quote.Offer.Cost, quote.TotalCost = "3", "3"
		close(p.entered)
		select {
		case <-p.release:
		case <-ctx.Done():
			return suppliers.Quote{}, ctx.Err()
		}
	}
	return quote, nil
}

func TestSupplierRoutingPriceOlderReadCannotOverwriteNewerUnchangedWindow(t *testing.T) {
	f := newRoutingPriceFixture(t)
	f.definition.OverrideMinor = ""
	f.public.Variants[0].UnitAmountMinor = "230"
	f.persistDefinition(t)
	f.priceRun(t)
	before, _ := f.currentRouting(t)
	previous, err := f.base.auth.client.SupplierPriceReview.Get(t.Context(), before.ID)
	if err != nil {
		t.Fatal(err)
	}
	provider := &routingPriceRaceProvider{purchaseProvider: f.provider, entered: make(chan struct{}), release: make(chan struct{})}
	worker, err := supply.NewPurchaser(f.base.auth.client, f.keys, []supply.PurchaseProvider{provider}, true, f.base.now)
	if err != nil {
		t.Fatal(err)
	}
	if err = worker.AddReadOnlyQuotes(f.fazer); err != nil {
		t.Fatal(err)
	}
	f.store = shopStore(f.base).WithSupplier(worker)
	ctx, cancel := context.WithTimeout(t.Context(), 10*time.Second)
	defer cancel()
	first := make(chan error, 1)
	firstJob := routingPriceJob(t, f.base.now().Add(time.Second).Unix(), 0)
	go func() { first <- f.store.RoutingPriceSyncHandler()(ctx, firstJob) }()
	select {
	case <-provider.entered:
	case <-ctx.Done():
		t.Fatal(ctx.Err())
	}
	secondErr := f.store.RoutingPriceSyncHandler()(ctx, routingPriceJob(t, f.base.now().Add(2*time.Second).Unix(), 0))
	close(provider.release)
	firstErr := <-first
	if firstErr != nil || secondErr != nil {
		t.Fatal("overlap failed", firstErr, secondErr)
	}
	after, binding := f.currentRouting(t)
	review, err := f.base.auth.client.SupplierPriceReview.Get(ctx, before.ID)
	if err != nil || after.CurrentRelease != before.CurrentRelease || after.Version != before.Version || review.Version != previous.Version+1 || review.SupplierTotal != "2" {
		t.Fatal("older stalled read replaced newer unchanged evidence", err)
	}
	comparison, err := suppliers.PublicationComparison(*binding.Data)
	if err != nil || comparison.HighestCost != "2" {
		t.Fatal("stale comparison became the retail floor", err)
	}
}
