//go:build integration

package integration

import (
	"errors"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/couponclaim"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
)

func TestDiscountRefreshCouponAndAutomaticShareMinimumFloor(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	if _, err := f.auth.client.User.UpdateOneID(f.admin.User.ID).SetRole(identity.RoleOwner).Save(ctx); err != nil {
		t.Fatal(err)
	}
	f.admin = f.auth.principalFromSession(t, f.admin)
	config := catalogConfig()
	config.Packages[0].Variants[0].AmountMinor = "500"
	game, err := f.catalog.Create(ctx, f.admin, "floor-fixture", config)
	if err != nil {
		t.Fatal(err)
	}
	game, err = f.catalog.Mutate(ctx, f.admin, game.ID, "publish", catalog.Change{Revision: game.Revision})
	if err != nil {
		t.Fatal(err)
	}
	f.game = game
	rule := startDiscount(t, f, f.admin, discountRule(f, "Floor offer", 90, discounts.ScopeAll, nil))
	coupon, err := f.catalog.SaveCoupon(ctx, f.admin, "", 0, catalog.CouponDefinition{Code: "FLOOR100", Name: "Floor fixture", Enabled: true, Kind: "percentage", Value: "100", Currency: "USD", StartsAt: f.now().Add(-time.Hour), EndsAt: f.now().Add(time.Hour), MinimumSubtotal: "0", Games: []string{}, Services: []string{}, Packages: []string{}, Categories: []string{"boosting"}})
	if err != nil {
		t.Fatal(err)
	}
	input := f.input("package")
	input.Answers = catalog.Answers{"mode": []byte(`"solo"`)}
	input.ExpectedAmount = "100"
	input.ExpectedDiscount = discountToken(rule)
	input.CouponCode = coupon.Definition.Code
	fixed, err := f.store.Create(ctx, f.buyer, input)
	if err != nil || fixed.Contract == nil || fixed.Contract.Data.AmountMinor != "100" || fixed.Contract.Data.Discount != nil || fixed.Contract.Data.PriceAdjustment == nil {
		t.Fatalf("floor tie must keep automatic fixed price: %+v %v", fixed.Contract, err)
	}
	input = f.input("custom")
	input.Answers = catalog.Answers{"mode": []byte(`"solo"`)}
	input.CouponCode = coupon.Definition.Code
	custom, err := f.store.Create(ctx, f.buyer, input)
	if err != nil {
		t.Fatal(err)
	}
	quote := f.quote(custom)
	quote.AmountMinor = "500"
	quoted, err := f.store.IssueQuote(ctx, f.admin, custom.Order.ID, quote)
	if err != nil || quoted.Quote == nil || quoted.Quote.Data.AmountMinor != "100" || quoted.Quote.Data.Discount != nil || quoted.Quote.Data.PriceAdjustment == nil {
		t.Fatalf("floor tie must keep automatic quote: %+v %v", quoted.Quote, err)
	}
	if _, err = f.store.Transition(ctx, f.buyer, custom.Order.ID, "accept", false, orders.Action{Version: quoted.Order.Version, QuoteID: quoted.Quote.ID, AcceptTerms: true, TermsVersion: quoted.Quote.Data.TermsVersion}); err != nil {
		t.Fatal(err)
	}
	n, err := f.auth.client.CouponClaim.Query().Where(couponclaim.CouponIDEQ(coupon.ID)).Count(ctx)
	if err != nil || n != 0 {
		t.Fatal("coupon losing at the shared floor must never be consumed", n, err)
	}
}

func freshSellerDiscountSessions(t *testing.T, f *resaleFixture) {
	t.Helper()
	refreshDiscountSessions(t, f.base)
	now := f.base.now()
	p := f.intake.buyer
	if _, err := f.base.auth.client.AuthSession.UpdateOneID(p.Session.ID).SetAuthenticatedAt(now).SetMfaVerifiedAt(now).SetLastSeenAt(now).SetExpiresAt(now.Add(8 * time.Hour)).Save(t.Context()); err != nil {
		t.Fatal(err)
	}
	f.intake.buyer = f.base.auth.principalFromSession(t, p)
}

func TestDiscountRefreshSellerActiveRowsOutliveHistoryPage(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	live, err := f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, "approve", resale.SellerDiscountChange{Version: pending.Version})
	if err != nil {
		t.Fatal(err)
	}
	input := resale.SellerDiscountInput{Percent: 20}
	preview, err := f.resale.PreviewSellerDiscount(ctx, f.intake.buyer, sellerSubmission(t, f), input)
	if err != nil {
		t.Fatal(err)
	}
	replacement, err := f.resale.RequestSellerDiscount(ctx, f.intake.buyer, sellerSubmission(t, f), resale.SellerDiscountRequest{RequestKey: uuid.NewString(), Percent: 20, Consent: true, PreviewHash: preview.PreviewHash})
	if err != nil {
		t.Fatal(err)
	}
	row, err := f.base.auth.client.SellerDiscount.Get(ctx, live.ID)
	if err != nil {
		t.Fatal(err)
	}
	// Synthetic already-decided history exceeds the bounded recent-history page.
	// Active occupancy keys still refer to the older live and pending records.
	for i := 1; i <= 25; i++ {
		at := row.CreatedAt.Add(time.Duration(i) * time.Second)
		_, err = f.base.auth.client.SellerDiscount.Create().SetListingID(row.ListingID).SetOfferID(row.OfferID).SetOfferVersion(row.OfferVersion).SetReleaseID(row.ReleaseID).SetSellerID(row.SellerID).SetPercent(row.Percent).SetState(discounts.SellerRejected).SetData(row.Data).SetRequestKey(uuid.NewString()).SetRequestHash(row.RequestHash).SetConsentedAt(at).SetCreatedAt(at).SetUpdatedAt(at).Save(ctx)
		if err != nil {
			t.Fatal(err)
		}
	}
	f.base.auth.clock.Add(60)
	state, err := f.resale.SellerDiscounts(ctx, f.intake.buyer, sellerSubmission(t, f))
	if err != nil || state.Live == nil || state.Live.ID != live.ID || state.Pending == nil || state.Pending.ID != replacement.ID {
		t.Fatalf("live/pending must not disappear behind history: %+v %v", state, err)
	}
	queue, err := f.resale.SellerDiscountQueue(ctx, f.base.admin, "pending", "")
	if err != nil || len(queue.Items) != 1 || queue.Items[0].Figures.Current == nil || queue.Items[0].Figures.Current.BuyerTotalMinor != "1110" || queue.Items[0].Figures.Now.BuyerTotalMinor != "1234" {
		t.Fatalf("replacement review must distinguish live and original prices: %+v %v", queue, err)
	}
}

func TestDiscountRefreshSellerReviewClockPausesWithoutRestart(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	f.base.auth.clock.Add(71 * 3600)
	freshSellerDiscountSessions(t, f)
	reserved := f.reserve(t)
	f.base.auth.clock.Add(10 * 3600)
	freshSellerDiscountSessions(t, f)
	queue, err := f.resale.SellerDiscountQueue(ctx, f.base.admin, "pending", "")
	if err != nil || queue.PendingCount != 1 || len(queue.Items) != 1 || queue.Items[0].ExpiresAt != nil || queue.Items[0].View != "on_hold" {
		t.Fatalf("reserved review must pause: %+v %v", queue, err)
	}
	if _, err = f.base.store.Transition(ctx, f.base.buyer, reserved.Order.ID, "cancel", false, orders.Action{Version: reserved.Order.Version}); err != nil {
		t.Fatal(err)
	}
	queue, err = f.resale.SellerDiscountQueue(ctx, f.base.admin, "pending", "")
	want := pending.CreatedAt.Add(82 * time.Hour)
	if err != nil || len(queue.Items) != 1 || queue.Items[0].ExpiresAt == nil || !queue.Items[0].ExpiresAt.Equal(want) {
		t.Fatalf("only one review hour remains after hold: %+v %v", queue, err)
	}
	f.base.auth.clock.Add(3599)
	freshSellerDiscountSessions(t, f)
	queue, err = f.resale.SellerDiscountQueue(ctx, f.base.admin, "pending", "")
	if err != nil || queue.PendingCount != 1 {
		t.Fatal("request expires too early", err)
	}
	f.base.auth.clock.Add(1)
	freshSellerDiscountSessions(t, f)
	queue, err = f.resale.SellerDiscountQueue(ctx, f.base.admin, "pending", "")
	if err != nil || queue.PendingCount != 0 || len(queue.Items) != 0 {
		t.Fatalf("review time must not restart: %+v %v", queue, err)
	}
	row, err := f.base.auth.client.SellerDiscount.Get(ctx, pending.ID)
	if err != nil || row.State != discounts.SellerExpired || row.PendingListingID != nil {
		t.Fatal("queue must persist expiry and release pending occupancy", err)
	}
	manager, err := discountStore(f.base).List(ctx, f.base.admin, "active", "", "")
	if err != nil || manager.SellerQueue != 0 {
		t.Fatalf("manager pending count must reconcile: %+v %v", manager, err)
	}
}

func TestDiscountRefreshSellerLateHoldCannotReviveRequest(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	f.base.auth.clock.Add(73 * 3600)
	freshSellerDiscountSessions(t, f)
	f.reserve(t)
	queue, err := f.resale.SellerDiscountQueue(t.Context(), f.base.admin, "", "")
	if err != nil || queue.PendingCount != 0 {
		t.Fatalf("a later hold cannot revive expired request: %+v %v", queue, err)
	}
	row, err := f.base.auth.client.SellerDiscount.Get(t.Context(), pending.ID)
	if err != nil || row.State != discounts.SellerExpired {
		t.Fatal(err)
	}
}

func TestDiscountRefreshSellerDecisionPersistsClosure(t *testing.T) {
	for _, changedOffer := range []bool{false, true} {
		t.Run(map[bool]string{false: "expired", true: "agreement-changed"}[changedOffer], func(t *testing.T) {
			f, pending := sellerDiscountSetup(t)
			if changedOffer {
				if _, err := f.base.auth.client.SellerOffer.UpdateOneID(f.offer.ID).AddVersion(1).Save(t.Context()); err != nil {
					t.Fatal(err)
				}
			} else {
				f.base.auth.clock.Add(73 * 3600)
				freshSellerDiscountSessions(t, f)
			}
			_, err := f.resale.DecideSellerDiscount(t.Context(), f.base.admin, pending.ID, "approve", resale.SellerDiscountChange{Version: pending.Version})
			if !errors.Is(err, resale.ErrConflict) {
				t.Fatal("stale review must be refused", err)
			}
			row, err := f.base.auth.client.SellerDiscount.Get(t.Context(), pending.ID)
			want := discounts.SellerExpired
			if changedOffer {
				want = discounts.SellerClosed
			}
			if err != nil || row.State != want || row.PendingListingID != nil {
				t.Fatalf("closure must commit despite rejected action: %+v %v", row, err)
			}
		})
	}
}

func TestDiscountRefreshSellerRequestRetryAfterEndIsIdempotent(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	if _, err := f.resale.ChangeSellerDiscount(ctx, f.intake.buyer, pending.ID, "withdraw", resale.SellerDiscountChange{Version: pending.Version}); err != nil {
		t.Fatal(err)
	}
	end := f.base.now().Add(time.Hour)
	input := resale.SellerDiscountInput{Percent: 20, EndsAt: &end}
	preview, err := f.resale.PreviewSellerDiscount(ctx, f.intake.buyer, sellerSubmission(t, f), input)
	if err != nil {
		t.Fatal(err)
	}
	request := resale.SellerDiscountRequest{RequestKey: uuid.NewString(), Percent: 20, EndsAt: &end, PreviewHash: preview.PreviewHash, Consent: true}
	first, err := f.resale.RequestSellerDiscount(ctx, f.intake.buyer, sellerSubmission(t, f), request)
	if err != nil {
		t.Fatal(err)
	}
	f.base.auth.clock.Add(2 * 3600)
	freshSellerDiscountSessions(t, f)
	again, err := f.resale.RequestSellerDiscount(ctx, f.intake.buyer, sellerSubmission(t, f), request)
	if err != nil || again.ID != first.ID {
		t.Fatalf("matching retry must recover the prior request: %+v %v", again, err)
	}
	otherZone := end.In(time.FixedZone("synthetic-offset", 3*3600+30*60))
	request.EndsAt = &otherZone
	again, err = f.resale.RequestSellerDiscount(ctx, f.intake.buyer, sellerSubmission(t, f), request)
	if err != nil || again.ID != first.ID {
		t.Fatalf("the same absolute end instant must recover the prior request across timezone spelling: %+v %v", again, err)
	}
	request.Percent = 21
	if _, err = f.resale.RequestSellerDiscount(ctx, f.intake.buyer, sellerSubmission(t, f), request); !errors.Is(err, resale.ErrConflict) {
		t.Fatal("changed idempotent payload must fail", err)
	}
}

func TestDiscountRefreshSellerRepeatedHoldsAddOnlyReservedTime(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	f.base.auth.clock.Add(60 * 3600)
	for index, duration := range []int64{2 * 3600, 3 * 3600} {
		freshSellerDiscountSessions(t, f)
		reserved := f.reserve(t)
		f.base.auth.clock.Add(duration)
		freshSellerDiscountSessions(t, f)
		if _, err := f.base.store.Transition(ctx, f.base.buyer, reserved.Order.ID, "cancel", false, orders.Action{Version: reserved.Order.Version}); err != nil {
			t.Fatal(err)
		}
		if index == 0 {
			f.base.auth.clock.Add(5 * 3600)
		}
	}
	queue, err := f.resale.SellerDiscountQueue(ctx, f.base.admin, "pending", "")
	want := pending.CreatedAt.Add(77 * time.Hour)
	if err != nil || len(queue.Items) != 1 || queue.Items[0].ExpiresAt == nil || !queue.Items[0].ExpiresAt.Equal(want) {
		t.Fatalf("two separate holds must add exactly five hours: %+v %v", queue, err)
	}
	f.base.auth.clock.Add(7 * 3600)
	freshSellerDiscountSessions(t, f)
	queue, err = f.resale.SellerDiscountQueue(ctx, f.base.admin, "pending", "")
	if err != nil || queue.PendingCount != 0 {
		t.Fatalf("neither hold restarts the original review allowance: %+v %v", queue, err)
	}
}
