//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/authaudit"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/couponclaim"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/discountrevision"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/orderquote"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/transferevent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/accountpricing"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discountmanager"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestDiscountRefreshRollbackGuardsUnacceptedPromises(t *testing.T) {
	for _, tc := range []struct {
		name, table, seed string
	}{
		{"issued custom quote", "order_quotes", `INSERT INTO order_quotes(id,order_id,revision,state,data,created_by,created_at) VALUES(UUID(),UUID(),1,'issued','{"price_adjustment":{"percent_off":10}}',UUID(),UTC_TIMESTAMP(6))`},
		{"issued coupon quote at minimum", "order_quotes", `INSERT INTO order_quotes(id,order_id,revision,state,data,created_by,created_at) VALUES(UUID(),UUID(),1,'issued','{"currency":"USD","subtotal_minor":"500","amount_minor":"100","discount":{"amount_minor":"400"}}',UUID(),UTC_TIMESTAMP(6))`},
		{"supplier quote", "supplier_quotes", `INSERT INTO supplier_quotes(id,user_id,shop_product_id,release_id,data,amount_minor,discount,expires_at,created_at) VALUES(UUID(),UUID(),UUID(),UUID(),'{}','100','{"percent_off":10}',UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))`},
		{"custom request lock", "orders", `INSERT INTO orders(id,user_id,game_id,game_name,slug,service,kind,request_key,request_hash,state,answers,snapshot,estimate,terms_version,created_at,updated_at) VALUES(UUID(),UUID(),UUID(),'Synthetic','synthetic','boost','custom',UUID(),'h','submitted','{}','{}','{"discount_lock":{"percent":10}}','test',UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))`},
		{"discounted estimate", "orders", `INSERT INTO orders(id,user_id,game_id,game_name,slug,service,kind,request_key,request_hash,state,answers,snapshot,estimate,terms_version,created_at,updated_at) VALUES(UUID(),UUID(),UUID(),'Synthetic','synthetic','boost','custom',UUID(),'h','submitted','{}','{}','{"sale":{"percent_off":10}}','test',UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			db := testDB(t)
			r := runner(t, db)
			ctx := t.Context()
			// Schema 51 is the newest reversible version; 52 onward are forward-only.
			if err := r.Apply(ctx, 51); err != nil {
				t.Fatal(err)
			}
			executeSQL(t, db, tc.seed)
			if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "discounted contracts and approved seller discounts are forward-only") {
				t.Fatal("an unaccepted discount promise must prevent rollback:", err)
			}
			if err := r.Verify(ctx); err != nil {
				t.Fatal("a refused rollback must leave the migration journal intact:", err)
			}
			executeSQL(t, db, "DELETE FROM "+tc.table)
			if err := r.Down(ctx, 1); err != nil {
				t.Fatal("without captured evidence the additive migration remains reversible:", err)
			}
		})
	}
}

func TestDiscountRefreshLiveAuthorityLimitsEditResumeAndStartNow(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	m := discountStore(f)
	_, owner := f.auth.staffLogin(t, "discount-refresh-owner@example.test", identity.RoleOwner)
	_, _, owner = f.auth.enroll(t, owner)
	editRule := startDiscount(t, f, owner, discountRule(f, "Owner live offer", 60, discounts.ScopeAll, nil))
	resumeRule := startDiscount(t, f, owner, discountRule(f, "Owner paused offer", 60, discounts.ScopeAll, nil))
	resumeRule, err := m.Act(ctx, owner, resumeRule.ID, "pause", discountmanager.ActionInput{Version: resumeRule.Version})
	if err != nil {
		t.Fatal(err)
	}
	startRule := startDiscount(t, f, owner, discountRule(f, "Owner scheduled offer", 60, discounts.ScopeAll, func(d *discounts.Definition) { d.StartsAt = f.now().Add(time.Hour) }))
	if startRule.Phase != discounts.PhaseScheduled {
		t.Fatal("start-now fixture must remain scheduled")
	}
	edited := editRule.Definition
	edited.Name = "Owner live offer revised"
	editPreview, err := m.Preview(ctx, owner, discountmanager.PreviewInput{Definition: edited, DiscountID: editRule.ID, Version: editRule.Version})
	if err != nil {
		t.Fatal(err)
	}
	resumePreview, err := m.Preview(ctx, owner, discountmanager.PreviewInput{Definition: resumeRule.Definition, DiscountID: resumeRule.ID, Version: resumeRule.Version})
	if err != nil {
		t.Fatal(err)
	}
	startPreview, err := m.Preview(ctx, owner, discountmanager.PreviewInput{Definition: startRule.Definition, DiscountID: startRule.ID, Version: startRule.Version})
	if err != nil {
		t.Fatal(err)
	}
	assertLimited := func(principal *identity.Principal) {
		t.Helper()
		for _, action := range []struct {
			name string
			run  func() error
		}{
			{"edit", func() error {
				_, e := m.Save(ctx, principal, editRule.ID, discountmanager.SaveInput{Version: editRule.Version, Definition: edited, PreviewHash: editPreview.PreviewHash})
				return e
			}},
			{"resume", func() error {
				_, e := m.Act(ctx, principal, resumeRule.ID, "resume", discountmanager.ActionInput{Version: resumeRule.Version, PreviewHash: resumePreview.PreviewHash})
				return e
			}},
			{"start now", func() error {
				_, e := m.Act(ctx, principal, startRule.ID, "activate", discountmanager.ActionInput{Version: startRule.Version, PreviewHash: startPreview.PreviewHash})
				return e
			}},
		} {
			var invalid *discounts.Invalid
			if e := action.run(); !errors.As(e, &invalid) || len(invalid.Issues) != 1 || invalid.Issues[0].Path != "percent" {
				t.Fatalf("%s must enforce the live administrator 50%% limit despite a valid owner preview: %v", action.name, e)
			}
		}
	}
	assertLimited(f.admin)
	// Keep the already authenticated owner Principal deliberately stale while
	// changing the persisted role. Every write must reload current authority.
	if _, err = f.auth.client.User.UpdateOneID(owner.User.ID).SetRole(identity.RoleAdmin).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if owner.User.Role != identity.RoleOwner {
		t.Fatal("fixture must retain a stale in-memory owner role")
	}
	assertLimited(owner)
	for _, before := range []discountmanager.View{editRule, resumeRule, startRule} {
		after, e := f.auth.client.Discount.Get(ctx, before.ID)
		if e != nil || after.Version != before.Version || after.Status != before.Status || after.Percent != 60 {
			t.Fatal("denied actions must not change the persisted rule", e)
		}
		if count, e := f.auth.client.DiscountRevision.Query().Where(discountrevision.DiscountIDEQ(before.ID)).Count(ctx); e != nil || count != before.Version {
			t.Fatal("denied actions must not create a revision", count, e)
		}
		if count, e := f.auth.client.AuthAudit.Query().Where(authaudit.TargetIDEQ(before.ID), authaudit.ActionHasPrefix("discount.")).Count(ctx); e != nil || count != before.Version {
			t.Fatal("denied actions must not record a successful mutation", count, e)
		}
	}
	currentAdmin := f.auth.principalFromSession(t, owner)
	for _, scenario := range []struct {
		rule   discountmanager.View
		action string
	}{{resumeRule, "resume"}, {startRule, "activate"}} {
		definition := scenario.rule.Definition
		definition.Percent = 50
		preview, e := m.Preview(ctx, currentAdmin, discountmanager.PreviewInput{Definition: definition, DiscountID: scenario.rule.ID, Version: scenario.rule.Version})
		if e != nil {
			t.Fatal("a fresh administrator can preview exactly 50%", e)
		}
		saved, e := m.Save(ctx, currentAdmin, scenario.rule.ID, discountmanager.SaveInput{Version: scenario.rule.Version, Definition: definition, PreviewHash: preview.PreviewHash})
		if e != nil || saved.Definition.Percent != 50 {
			t.Fatal("an administrator may lower an owner rule to the permitted limit", e)
		}
		preview, e = m.Preview(ctx, currentAdmin, discountmanager.PreviewInput{Definition: saved.Definition, DiscountID: saved.ID, Version: saved.Version})
		if e != nil {
			t.Fatal(e)
		}
		active, e := m.Act(ctx, currentAdmin, saved.ID, scenario.action, discountmanager.ActionInput{Version: saved.Version, PreviewHash: preview.PreviewHash})
		if e != nil || active.Status != discounts.StatusActive || active.Phase != discounts.PhaseLive || active.Definition.Percent != 50 || active.Version != saved.Version+1 {
			t.Fatalf("a permitted 50%% rule must %s with a fresh version-bound preview: %+v %v", scenario.action, active, e)
		}
	}
}

func refreshSellerObligation(t *testing.T, f *resaleFixture) {
	t.Helper()
	payload, err := json.Marshal(map[string]string{"offer_id": f.offer.ID})
	if err != nil {
		t.Fatal(err)
	}
	if err = f.store.SellerObligationHandler()(t.Context(), jobs.Job{Payload: payload}); err != nil {
		t.Fatal(err)
	}
}

func refreshDiscountReservation(t *testing.T, f *resaleFixture) orders.Detail {
	t.Helper()
	public, err := f.resale.Published(t.Context(), f.listing.ID)
	if err != nil || public.Price == nil || public.Price.Discount == nil || public.Price.AmountMinor != "1110" {
		t.Fatalf("approved price is unavailable: %+v %v", public.Price, err)
	}
	input := f.reserveInput()
	input.ExpectedAmount, input.ExpectedDiscount = "1110", public.Price.Discount.Token
	detail, err := f.resale.Reserve(t.Context(), f.base.buyer, f.listing.ID, input)
	if err != nil {
		t.Fatal(err)
	}
	return detail
}

func TestDiscountRefreshSellerCosmeticRepublicationRetainsPayoutConsent(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	if _, err := f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, "approve", resale.SellerDiscountChange{Version: pending.Version}); err != nil {
		t.Fatal(err)
	}
	listing, err := f.base.auth.client.AccountListing.Get(ctx, f.listing.ID)
	if err != nil {
		t.Fatal(err)
	}
	product := resaleProduct()
	product.Description += " Revised public description only."
	originalRelease := f.listing.ReleaseID
	f.listing, err = f.resale.ChangeListing(ctx, f.base.admin, listing.ID, "publish", resale.ListingInput{Version: listing.Version, Product: product, PublicReviewed: true})
	if err != nil || f.listing.ReleaseID == originalRelease {
		t.Fatal("fixture must create a distinct listing release", err)
	}
	refreshSellerObligation(t, f)
	detail := refreshDiscountReservation(t, f)
	attempt := f.start(t, detail)
	f.issue(t, attempt)
	if receipt := f.reconcile(t, f.paidEvidence(t, attempt, "997", "11.10")); receipt.State != "settled" {
		t.Fatal(receipt.Issue)
	}
	payout, err := f.base.auth.client.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(f.offer.ID)).Only(ctx)
	if err != nil || payout.Amount != "9.510000" || payout.Version != 2 {
		t.Fatal("cosmetic republication cannot strand the seller-consented amendment", err)
	}
	listed, err := f.base.store.List(ctx, f.base.buyer, false, "", "", "")
	if err != nil || len(listed.Orders) != 1 || listed.Orders[0].AcceptedPrice == nil || listed.Orders[0].AcceptedPrice.OriginalMinor != "1234" || listed.Orders[0].AcceptedPrice.AmountMinor != "1110" || listed.Orders[0].AcceptedPrice.DiscountPercentOff == nil || *listed.Orders[0].AcceptedPrice.DiscountPercentOff != 10 {
		t.Fatalf("accepted list must preserve exact old/new price facts: %+v %v", listed, err)
	}
}

func TestDiscountRefreshSellerConcurrentApproveAndReserve(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	start := make(chan struct{})
	var group sync.WaitGroup
	var approveErr, reserveErr error
	var detail orders.Detail
	group.Add(2)
	go func() {
		defer group.Done()
		<-start
		_, approveErr = f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, "approve", resale.SellerDiscountChange{Version: pending.Version})
	}()
	go func() {
		defer group.Done()
		<-start
		detail, reserveErr = f.resale.Reserve(ctx, f.base.buyer, f.listing.ID, f.reserveInput())
	}()
	close(start)
	group.Wait()
	if approveErr == nil {
		if !errors.Is(reserveErr, resale.ErrConflict) {
			t.Fatal("the old reviewed price must conflict if approval wins", reserveErr)
		}
		return
	}
	if !errors.Is(approveErr, resale.ErrConflict) || reserveErr != nil || detail.Contract == nil || detail.Contract.Data.AmountMinor != "1234" || detail.Contract.Data.PriceAdjustment != nil {
		t.Fatalf("a reservation winning the fence preserves its original price: %+v %v %v", detail.Contract, approveErr, reserveErr)
	}
	row, err := f.base.auth.client.SellerDiscount.Get(ctx, pending.ID)
	if err != nil || row.State != discounts.SellerPending {
		t.Fatal("approval must remain pending while reserved", err)
	}
}

func TestDiscountRefreshSellerConcurrentRemoveAndReserve(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	live, err := f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, "approve", resale.SellerDiscountChange{Version: pending.Version})
	if err != nil {
		t.Fatal(err)
	}
	public, err := f.resale.Published(ctx, f.listing.ID)
	if err != nil || public.Price == nil || public.Price.Discount == nil {
		t.Fatal(err)
	}
	input := f.reserveInput()
	input.ExpectedAmount, input.ExpectedDiscount = "1110", public.Price.Discount.Token
	start := make(chan struct{})
	var group sync.WaitGroup
	var removeErr, reserveErr error
	var detail orders.Detail
	group.Add(2)
	go func() {
		defer group.Done()
		<-start
		_, removeErr = f.resale.ChangeSellerDiscount(ctx, f.intake.buyer, live.ID, "remove", resale.SellerDiscountChange{Version: live.Version})
	}()
	go func() {
		defer group.Done()
		<-start
		detail, reserveErr = f.resale.Reserve(ctx, f.base.buyer, f.listing.ID, input)
	}()
	close(start)
	group.Wait()
	if removeErr != nil {
		t.Fatal("seller removal remains available on either side of reservation", removeErr)
	}
	if reserveErr != nil {
		if !errors.Is(reserveErr, resale.ErrConflict) {
			t.Fatal(reserveErr)
		}
		public, err = f.resale.Published(ctx, f.listing.ID)
		if err != nil || public.Price.AmountMinor != "1234" || public.Price.Discount != nil {
			t.Fatal("removal winning the fence restores original price", err)
		}
		return
	}
	if detail.Contract == nil || detail.Contract.Data.AmountMinor != "1110" {
		t.Fatal("reservation winning the fence keeps its captured price")
	}
	refreshSellerObligation(t, f)
	attempt := f.start(t, detail)
	f.issue(t, attempt)
	if receipt := f.reconcile(t, f.paidEvidence(t, attempt, "998", "11.10")); receipt.State != "settled" {
		t.Fatal(receipt.Issue)
	}
	payout, err := f.base.auth.client.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(f.offer.ID)).Only(ctx)
	if err != nil || payout.Amount != "9.510000" {
		t.Fatal("later removal preserves the reserved seller consent", err)
	}
}

func TestDiscountRefreshSellerConcurrentDecisionsHaveOneWinner(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	start := make(chan struct{})
	var group sync.WaitGroup
	results := make([]error, 2)
	for index, action := range []string{"approve", "reject"} {
		group.Add(1)
		go func(index int, action string) {
			defer group.Done()
			<-start
			_, results[index] = f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, action, resale.SellerDiscountChange{Version: pending.Version, Note: "Synthetic competing staff decision."})
		}(index, action)
	}
	close(start)
	group.Wait()
	want := discounts.SellerApproved
	if results[0] == nil {
		if !errors.Is(results[1], resale.ErrConflict) {
			t.Fatal("the second decision must conflict", results[1])
		}
	} else {
		want = discounts.SellerRejected
		if !errors.Is(results[0], resale.ErrConflict) || results[1] != nil {
			t.Fatal("exactly one decision must commit", results)
		}
	}
	row, err := f.base.auth.client.SellerDiscount.Get(ctx, pending.ID)
	if err != nil || row.State != want || row.Version != pending.Version+1 || row.PendingListingID != nil {
		t.Fatal("one versioned decision must release pending occupancy", err)
	}
}

func TestDiscountRefreshSellerCommittedPayoutDoesNotBlockBuyer(t *testing.T) {
	for _, state := range []string{"approved", "creating", "uncertain"} {
		t.Run(state, func(t *testing.T) {
			f, pending := sellerDiscountSetup(t)
			ctx := t.Context()
			if _, err := f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, "approve", resale.SellerDiscountChange{Version: pending.Version}); err != nil {
				t.Fatal(err)
			}
			refreshSellerObligation(t, f)
			payout, err := f.base.auth.client.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(f.offer.ID)).Only(ctx)
			if err != nil {
				t.Fatal(err)
			}
			// Seed a pre-existing committed/uncertain payout without dispatching funds.
			if _, err = f.base.auth.client.MoneyTransfer.UpdateOneID(payout.ID).SetState(state).Save(ctx); err != nil {
				t.Fatal(err)
			}
			detail := refreshDiscountReservation(t, f)
			attempt := f.start(t, detail)
			f.issue(t, attempt)
			if receipt := f.reconcile(t, f.paidEvidence(t, attempt, "999", "11.10")); receipt.State != "settled" {
				t.Fatal("payout finance hold cannot block buyer settlement", receipt.Issue)
			}
			current, err := f.base.auth.client.MoneyTransfer.Get(ctx, payout.ID)
			if err != nil || current.Amount != payout.Amount || current.Version != payout.Version || current.State != state {
				t.Fatal("committed payout must remain unchanged", err)
			}
			if count, err := f.base.auth.client.AuthAudit.Query().Where(authaudit.ActionEQ("payments.seller_discount_payout_held")).Count(ctx); err != nil || count != 1 {
				t.Fatal("finance hold must be recorded once", count, err)
			}
			if count, err := f.base.auth.client.TransferEvent.Query().Where(transferevent.TransferIDEQ(payout.ID), transferevent.ActionEQ("amount_amended")).Count(ctx); err != nil || count != 0 {
				t.Fatal("no amendment may be recorded for a committed payout", count, err)
			}
		})
	}
}

func TestDiscountRefreshSellerDelayedObligationUsesPaidContractOnce(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	if _, err := f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, "approve", resale.SellerDiscountChange{Version: pending.Version}); err != nil {
		t.Fatal(err)
	}
	detail := refreshDiscountReservation(t, f)
	attempt := f.start(t, detail)
	f.issue(t, attempt)
	if receipt := f.reconcile(t, f.paidEvidence(t, attempt, "1000", "11.10")); receipt.State != "settled" {
		t.Fatal(receipt.Issue)
	}
	if count, err := f.base.auth.client.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(f.offer.ID)).Count(ctx); err != nil || count != 0 {
		t.Fatal("fixture must defer the obligation job until after paid settlement", count, err)
	}
	refreshSellerObligation(t, f)
	refreshSellerObligation(t, f)
	payout, err := f.base.auth.client.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(f.offer.ID)).Only(ctx)
	if err != nil || payout.Amount != "9.510000" || payout.Version != 1 {
		t.Fatal("delayed job must create exactly the effective obligation", err)
	}
	if count, err := f.base.auth.client.TransferEvent.Query().Where(transferevent.TransferIDEQ(payout.ID), transferevent.ActionEQ("obligation_created")).Count(ctx); err != nil || count != 1 {
		t.Fatal("job retry must not duplicate the obligation event", count, err)
	}
}

func TestDiscountRefreshCouponReadFailureDoesNotIssueHigherQuote(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	rule := startDiscount(t, f, f.admin, discountRule(f, "Automatic custom discount", 10, discounts.ScopeAll, nil))
	coupon, err := f.catalog.SaveCoupon(ctx, f.admin, "", 0, catalog.CouponDefinition{Code: "BETTER50", Name: "Better coupon", Enabled: true, Kind: "percentage", Value: "50", Currency: "USD", StartsAt: f.now().Add(-time.Hour), EndsAt: f.now().Add(time.Hour), MinimumSubtotal: "0", Games: []string{}, Services: []string{}, Packages: []string{}, Categories: []string{"boosting"}})
	if err != nil {
		t.Fatal(err)
	}
	input := f.input("custom")
	input.CouponCode = coupon.Definition.Code
	detail, err := f.store.Create(ctx, f.buyer, input)
	if err != nil {
		t.Fatal(err)
	}
	// A JSON type failure represents unreadable stored coupon facts, not a
	// checked business outcome that the coupon is unavailable.
	executeSQL(t, f.auth.db, "UPDATE coupons SET definition=JSON_SET(definition,'$.name',1) WHERE id=?", coupon.ID)
	if _, err = f.store.PreviewQuote(ctx, f.admin, detail.Order.ID, f.quote(detail)); err == nil {
		t.Fatal("a coupon read failure must not preview a higher automatic price")
	}
	if _, err = f.store.IssueQuote(ctx, f.admin, detail.Order.ID, f.quote(detail)); err == nil {
		t.Fatal("a coupon read failure must not issue a higher automatic price")
	}
	if count, countErr := f.auth.client.OrderQuote.Query().Where(orderquote.OrderIDEQ(detail.Order.ID)).Count(ctx); countErr != nil || count != 0 {
		t.Fatal("failed coupon resolution must not capture a quote", count, countErr)
	}
	packageInput := f.input("package")
	packageInput.CouponCode, packageInput.ExpectedAmount, packageInput.ExpectedDiscount = coupon.Definition.Code, "1110", discountToken(rule)
	if _, err = f.store.Create(ctx, f.buyer, packageInput); err == nil {
		t.Fatal("a failed coupon read must not capture a higher fixed-package price")
	}
	disabled := coupon.Definition
	disabled.Enabled = false
	disabledJSON, err := json.Marshal(disabled)
	if err != nil {
		t.Fatal(err)
	}
	executeSQL(t, f.auth.db, "UPDATE coupons SET definition=? WHERE id=?", string(disabledJSON), coupon.ID)
	quoted, err := f.store.IssueQuote(ctx, f.admin, detail.Order.ID, f.quote(detail))
	if err != nil || quoted.Quote == nil || quoted.Quote.Data.AmountMinor != "1800" || quoted.Quote.Data.PriceAdjustment == nil || quoted.Quote.Data.Discount != nil {
		t.Fatal("a checked unavailable coupon may use the automatic discount:", err)
	}
	packageDetail, err := f.store.Create(ctx, f.buyer, packageInput)
	if err != nil || packageDetail.Contract == nil || packageDetail.Contract.Data.AmountMinor != "1110" || packageDetail.Contract.Data.Discount != nil || packageDetail.Contract.Data.PriceAdjustment == nil {
		t.Fatal("a fixed package may discard an unavailable unused code:", err)
	}
	if count, countErr := f.auth.client.CouponClaim.Query().Where(couponclaim.CouponIDEQ(coupon.ID)).Count(ctx); countErr != nil || count != 0 {
		t.Fatal("an unavailable unused code must not claim any use", count, countErr)
	}
}

func TestDiscountRefreshLegacyIssuedCouponQuoteKeepsAcceptedFigures(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	// A 100% coupon stored before the role limits; it can no longer be saved.
	coupon := storedCoupon(t, f.auth.client, catalog.CouponDefinition{Code: "LEGACY100", Name: "Legacy issued coupon", Enabled: true, Kind: "percentage", Value: "100", Currency: "USD", StartsAt: f.now().Add(-time.Hour), EndsAt: f.now().Add(time.Hour), MinimumSubtotal: "0", Games: []string{}, Services: []string{}, Packages: []string{}, Categories: []string{"boosting"}})
	input := f.input("custom")
	input.CouponCode = coupon.Code
	detail, err := f.store.Create(ctx, f.buyer, input)
	if err != nil {
		t.Fatal(err)
	}
	quoted, err := f.store.IssueQuote(ctx, f.admin, detail.Order.ID, f.quote(detail))
	if err != nil || quoted.Quote == nil || quoted.Quote.Data.AmountMinor != "200" {
		t.Fatal("new quotes must keep the 90% maximum and USD 1.00 minimum:", err)
	}
	// Reconstruct an immutable quote issued by schema-50 code before this
	// release. New quote creation above cannot produce the old one-cent floor.
	executeSQL(t, f.auth.db, "UPDATE order_quotes SET data=JSON_SET(data,'$.amount_minor','1','$.discount.amount_minor','1999','$.lines[1].amount_minor','-1999') WHERE id=?", quoted.Quote.ID)
	accept := orders.Action{Version: quoted.Order.Version, QuoteID: quoted.Quote.ID, AcceptTerms: true, TermsVersion: quoted.Quote.Data.TermsVersion}
	executeSQL(t, f.auth.db, "UPDATE coupons SET version=version+1 WHERE id=?", coupon.ID)
	if _, err = f.store.Transition(ctx, f.buyer, detail.Order.ID, "accept", false, accept); err == nil {
		t.Fatal("legacy compatibility must still reject a changed coupon version")
	}
	executeSQL(t, f.auth.db, "UPDATE coupons SET version=? WHERE id=?", coupon.Version, coupon.ID)
	accepted, err := f.store.Transition(ctx, f.buyer, detail.Order.ID, "accept", false, accept)
	if err != nil || accepted.Contract == nil || accepted.Contract.Data.AmountMinor != "1" || accepted.Contract.Data.Discount == nil || accepted.Contract.Data.Discount.AmountMinor != "1999" {
		t.Fatal("an existing issued quote must preserve its original figures:", err)
	}
	if count, countErr := f.auth.client.CouponClaim.Query().Where(couponclaim.CouponIDEQ(coupon.ID)).Count(ctx); countErr != nil || count != 1 {
		t.Fatal("the accepted legacy quote claims its coupon once", count, countErr)
	}
	// A new quote with the same stored coupon keeps the 90% bound and can be accepted.
	input = f.input("custom")
	input.CouponCode = coupon.Code
	second, err := f.store.Create(ctx, f.buyer, input)
	if err != nil {
		t.Fatal(err)
	}
	quoted, err = f.store.IssueQuote(ctx, f.admin, second.Order.ID, f.quote(second))
	if err != nil || quoted.Quote == nil || quoted.Quote.Data.AmountMinor != "200" {
		t.Fatal("new quote must keep the 90% bound:", err)
	}
	accepted, err = f.store.Transition(ctx, f.buyer, second.Order.ID, "accept", false, orders.Action{Version: quoted.Order.Version, QuoteID: quoted.Quote.ID, AcceptTerms: true, TermsVersion: quoted.Quote.Data.TermsVersion})
	if err != nil || accepted.Contract == nil || accepted.Contract.Data.AmountMinor != "200" {
		t.Fatal("a bounded quote with a stored above-limit coupon must be acceptable:", err)
	}
}

func TestDiscountRefreshReadinessRequiresNullableSellerLifecycle(t *testing.T) {
	db := testDB(t)
	r := runner(t, db)
	ctx := t.Context()
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct{ column, required, optional string }{
		{"pending_listing_id", "ALTER TABLE seller_discounts MODIFY COLUMN pending_listing_id VARCHAR(36) NOT NULL DEFAULT ''", "ALTER TABLE seller_discounts MODIFY COLUMN pending_listing_id VARCHAR(36) NULL"},
		{"live_listing_id", "ALTER TABLE seller_discounts MODIFY COLUMN live_listing_id VARCHAR(36) NOT NULL DEFAULT ''", "ALTER TABLE seller_discounts MODIFY COLUMN live_listing_id VARCHAR(36) NULL"},
		{"ends_at", "ALTER TABLE seller_discounts MODIFY COLUMN ends_at DATETIME(6) NOT NULL DEFAULT '2000-01-01 00:00:00'", "ALTER TABLE seller_discounts MODIFY COLUMN ends_at DATETIME(6) NULL"},
		{"decided_at", "ALTER TABLE seller_discounts MODIFY COLUMN decided_at DATETIME(6) NOT NULL DEFAULT '2000-01-01 00:00:00'", "ALTER TABLE seller_discounts MODIFY COLUMN decided_at DATETIME(6) NULL"},
		{"removed_at", "ALTER TABLE seller_discounts MODIFY COLUMN removed_at DATETIME(6) NOT NULL DEFAULT '2000-01-01 00:00:00'", "ALTER TABLE seller_discounts MODIFY COLUMN removed_at DATETIME(6) NULL"},
	} {
		t.Run(tc.column, func(t *testing.T) {
			ctx := t.Context()
			if _, err := db.ExecContext(ctx, tc.required); err != nil {
				t.Fatal(err)
			}
			if err := database.Ready(ctx, db); err == nil || !strings.Contains(err.Error(), "nullability") {
				t.Fatal("startup must reject lifecycle columns that cannot be cleared:", err)
			}
			if _, err := db.ExecContext(ctx, tc.optional); err != nil {
				t.Fatal(err)
			}
			if err := database.Ready(ctx, db); err != nil {
				t.Fatal("restored nullability must pass startup:", err)
			}
		})
	}
}

// refreshDiscountSessions represents new fixture sign-ins after synthetic time
// travel. It performs no external authentication or message action.
func refreshDiscountSessions(t *testing.T, f *orderFixture) {
	t.Helper()
	now := f.now()
	for _, p := range []*identity.Principal{f.admin, f.buyer} {
		if _, err := f.auth.client.AuthSession.UpdateOneID(p.Session.ID).SetAuthenticatedAt(now).SetMfaVerifiedAt(now).SetLastSeenAt(now).SetExpiresAt(now.Add(8 * time.Hour)).Save(t.Context()); err != nil {
			t.Fatal(err)
		}
	}
	f.admin = f.auth.principalFromSession(t, f.admin)
	f.buyer = f.auth.principalFromSession(t, f.buyer)
}

func TestDiscountRefreshCustomRevisionDoesNotRenewRequestWindow(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	first := startDiscount(t, f, f.admin, discountRule(f, "Original custom discount", 15, discounts.ScopeAll, nil))
	detail := f.create(t, "custom")
	deadline := detail.Estimate.DiscountLock.Until
	manager := discountStore(f)
	if _, err := manager.Act(ctx, f.admin, first.ID, "end", discountmanager.ActionInput{Version: first.Version}); err != nil {
		t.Fatal(err)
	}
	f.auth.clock.Add(int64(29 * 24 * time.Hour / time.Second))
	refreshDiscountSessions(t, f)
	better := startDiscount(t, f, f.admin, discountRule(f, "Better on day 29", 20, discounts.ScopeAll, nil))
	revised, err := f.store.Revise(ctx, f.buyer, detail.Order.ID, orders.Revision{Version: detail.Order.Version, Answers: f.input("custom").Answers})
	if err != nil || revised.Estimate.DiscountLock == nil || revised.Estimate.DiscountLock.Percent != 20 || !revised.Estimate.DiscountLock.Until.Equal(deadline) {
		t.Fatalf("a revision may improve percent without renewing deadline: %+v %v", revised.Estimate.DiscountLock, err)
	}
	if _, err = manager.Act(ctx, f.admin, better.ID, "end", discountmanager.ActionInput{Version: better.Version}); err != nil {
		t.Fatal(err)
	}
	f.auth.clock.Add(int64(2 * 24 * time.Hour / time.Second))
	refreshDiscountSessions(t, f)
	quoted, err := f.store.IssueQuote(ctx, f.admin, revised.Order.ID, f.quote(revised))
	if err != nil || quoted.Quote == nil || quoted.Quote.Data.AmountMinor != "2000" || quoted.Quote.Data.PriceAdjustment != nil {
		t.Fatal("the expired original request promise must not apply on day 31:", err)
	}
}

func TestDiscountRefreshProjectsEveryAccountBatch(t *testing.T) {
	f := resaleDraftDB(t, "consignment", false)
	ctx := t.Context()
	owned := f.playoraListing(t)
	client := f.base.auth.client
	row, err := client.AccountListing.Get(ctx, owned.ID)
	if err != nil {
		t.Fatal(err)
	}
	release, err := client.AccountListingRelease.Get(ctx, owned.ReleaseID)
	if err != nil {
		t.Fatal(err)
	}
	// More than one 200-row page, with deterministic trailing IDs. Synthetic
	// copies only exercise projection; no customer or listing publication runs.
	creates := make([]*ent.AccountListingCreate, 0, 205)
	releases := make([]*ent.AccountListingReleaseCreate, 0, 205)
	for index := range 205 {
		id := fmt.Sprintf("ffffffff-ffff-4fff-8fff-%012d", index)
		releaseID := uuid.NewString()
		creates = append(creates, client.AccountListing.Create().SetID(id).SetOrigin(accountlisting.OriginPlayora).SetGameID(row.GameID).SetGameName(row.GameName).SetSlug(row.Slug).SetState("published").SetDraft(row.Draft).SetCurrentRelease(releaseID).SetPublicTitle(row.PublicTitle).SetPublicRegion(row.PublicRegion).SetPublicRank(row.PublicRank).SetPublicCurrency(row.PublicCurrency).SetPublicAmountMinor(row.PublicAmountMinor).SetCreatedAt(f.base.now()).SetUpdatedAt(f.base.now()))
		releases = append(releases, client.AccountListingRelease.Create().SetID(releaseID).SetListingID(id).SetVersion(1).SetData(release.Data).SetCreatedBy(f.base.admin.User.ID).SetCreatedAt(f.base.now()))
	}
	if _, err = client.AccountListing.CreateBulk(creates...).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = client.AccountListingRelease.CreateBulk(releases...).Save(ctx); err != nil {
		t.Fatal(err)
	}
	rule := startDiscount(t, f.base, f.base.admin, discountRule(f.base, "Every account batch", 10, discounts.ScopeCategory, func(d *discounts.Definition) { d.Category = discounts.CategoryAccounts }))
	if count, countErr := client.AccountListing.Query().Where(accountlisting.StateEQ("published"), accountlisting.BrowseAmountMinorEQ(1110)).Count(ctx); countErr != nil || count != 206 {
		t.Fatal("every page must receive the effective browse price", count, countErr)
	}
	manager := discountStore(f.base)
	if _, err = manager.Act(ctx, f.base.admin, rule.ID, "end", discountmanager.ActionInput{Version: rule.Version}); err != nil {
		t.Fatal(err)
	}
	if count, countErr := client.AccountListing.Query().Where(accountlisting.BrowseAmountMinorNotNil()).Count(ctx); countErr != nil || count != 0 {
		t.Fatal("ending a rule must clear later pages too", count, countErr)
	}
	// The worker path also refreshes all pages when a scheduled rule crosses
	// its boundary without a staff write.
	start := f.base.now().Add(time.Hour)
	end := start.Add(time.Hour)
	startDiscount(t, f.base, f.base.admin, discountRule(f.base, "Scheduled account batches", 10, discounts.ScopeCategory, func(d *discounts.Definition) {
		d.Category, d.StartsAt, d.EndsAt = discounts.CategoryAccounts, start, &end
	}))
	if err = discounts.ReprojectNow(ctx, client, start); err != nil {
		t.Fatal(err)
	}
	if count, countErr := client.AccountListing.Query().Where(accountlisting.BrowseAmountMinorEQ(1110)).Count(ctx); countErr != nil || count != 206 {
		t.Fatal("scheduled start must refresh every page", count, countErr)
	}
	if err = discounts.ReprojectNow(ctx, client, end); err != nil {
		t.Fatal(err)
	}
	if count, countErr := client.AccountListing.Query().Where(accountlisting.BrowseAmountMinorNotNil()).Count(ctx); countErr != nil || count != 0 {
		t.Fatal("scheduled end must clear every page", count, countErr)
	}
}

func TestDiscountRefreshSupplierFreshCostIsPersistedFloor(t *testing.T) {
	f := nexusCheckoutFixture(t, false)
	base := f.payment.base
	ctx := t.Context()
	if _, err := base.auth.client.User.UpdateOneID(base.admin.User.ID).SetRole(identity.RoleOwner).Save(ctx); err != nil {
		t.Fatal(err)
	}
	base.admin = base.auth.principalFromSession(t, base.admin)
	rule := startDiscount(t, base, base.admin, discountRule(base, "Supplier floor", 90, discounts.ScopeCategory, func(d *discounts.Definition) { d.Category = discounts.CategoryShop }))
	public, err := f.shop.Published(ctx, base.game.Slug, f.product.ID)
	// 90% off 1234 leaves 123.4; whole-cent rounding may not exceed the 90% maximum (FAZER209).
	if err != nil || public.From == nil || public.From.AmountMinor != "124" {
		t.Fatal("the published display must stop at the 90% maximum above its supplier cost:", public.From, err)
	}
	// The fresh provider quote raises the cost from 1.005 to 9.9991 USD.
	// Its ceil-to-cent floor is exactly USD 10.00, above the 90% result.
	f.provider.quote.TotalCost = "9.9991"
	f.provider.result.Cost = "9.9991"
	quote := f.quote(t)
	if quote.AmountMinor != "1000" || quote.OriginalMinor != "1234" || quote.Discount == nil || quote.Discount.PercentOff != 18 {
		t.Fatalf("fresh cost floor must determine the quote: %+v", quote)
	}
	stored, err := base.auth.client.SupplierQuote.Get(ctx, quote.ID)
	if err != nil || stored.AmountMinor != "1000" || stored.Discount["floor_reason"] != discounts.FloorSupplierCost {
		t.Fatal("the quote must persist its discounted amount and floor evidence:", err)
	}
	binding, err := base.auth.client.SupplierBinding.Get(ctx, f.product.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	unreadable := *binding.Data
	unreadable.Product.Offers = append([]suppliers.Offer{}, binding.Data.Product.Offers...)
	unreadable.Product.Offers[0].Cost = "unreadable"
	if _, err = base.auth.client.SupplierBinding.UpdateOneID(binding.ID).SetData(&unreadable).Save(ctx); err == nil {
		t.Fatal("typed supplier decimals must reject malformed cost before persistence")
	}
	// Zero is valid decimal JSON, but cannot establish a positive cost floor.
	unreadable.Product.Offers[0].Cost = "0"
	if _, err = base.auth.client.SupplierBinding.UpdateOneID(binding.ID).SetData(&unreadable).Save(ctx); err != nil {
		t.Fatal(err)
	}
	public, err = f.shop.Published(ctx, base.game.Slug, f.product.ID)
	if err != nil || public.From == nil || public.From.AmountMinor != "1234" || public.From.Discount != nil {
		t.Fatal("unreadable display cost must keep the regular price:", err)
	}
	// Bypass the writer only inside this isolated fixture to prove corrupt
	// persisted JSON fails closed at the read boundary instead of guessing.
	if _, err = base.auth.db.ExecContext(ctx, "UPDATE supplier_bindings SET data=JSON_SET(data, '$.product.offers[0].cost', ?) WHERE id=?", "unreadable", binding.ID); err != nil {
		t.Fatal(err)
	}
	if _, err = f.shop.Published(ctx, base.game.Slug, f.product.ID); err == nil {
		t.Fatal("corrupt persisted supplier cost must fail closed")
	}
	if err = base.auth.client.SupplierBinding.DeleteOneID(binding.ID).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = f.shop.Published(ctx, base.game.Slug, f.product.ID); err == nil {
		t.Fatal("a missing required supplier binding must fail closed")
	}
	if _, err = base.auth.client.SupplierBinding.Create().SetID(binding.ID).SetShopProductID(binding.ShopProductID).SetReleaseID(*binding.ReleaseID).SetData(binding.Data).SetCreatedAt(binding.CreatedAt).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = discountStore(base).Act(ctx, base.admin, rule.ID, "end", discountmanager.ActionInput{Version: rule.Version}); err != nil {
		t.Fatal(err)
	}
	reserved, err := f.shop.ReserveSupplier(ctx, base.buyer, base.game.Slug, f.product.ID, f.acceptance(quote))
	if err != nil {
		t.Fatal("the issued supplier quote keeps its price after the rule ends:", err)
	}
	detail, err := base.store.Get(ctx, base.buyer, reserved.OrderID, false)
	if err != nil || detail.Contract == nil || detail.Contract.Data.AmountMinor != "1000" || detail.Contract.Data.SubtotalMinor != "1234" || detail.Contract.Data.PriceAdjustment == nil {
		t.Fatal("the supplier contract must capture exactly the cost-bounded quote:", err)
	}
	attempt := f.payment.start(t, detail)
	f.payment.issue(t, attempt)
	if receipt := f.payment.reconcile(t, f.payment.paidEvidence(t, attempt, "994", "10.00")); receipt.State != "settled" {
		t.Fatal("the exact discounted supplier total must settle:", receipt.Issue)
	}
	purchase, err := base.auth.client.SupplierPurchase.Query().Where(supplierpurchase.OrderIDEQ(reserved.OrderID)).Only(ctx)
	if err != nil || purchase.AmountMinor != "1000" || purchase.MaximumCost != "9.9991" {
		t.Fatal("supplier dispatch must retain the exact payable and maximum cost:", err)
	}
	if err = f.worker.Dispatch(ctx, purchase.ID); err != nil || f.provider.calls.Load() != 1 {
		t.Fatal("synthetic delivery must accept the paid discounted contract:", err)
	}
}

func TestDiscountRefreshSupplierQuantityUsesExactTotalCostFloor(t *testing.T) {
	f := nexusCheckoutFixtureWithProduct(t, false, nil, func(product *suppliers.Product) {
		product.Offers[0].Quantity = suppliers.Quantity{Kind: "multiple", Min: "2", Max: "10", Step: "1"}
	})
	base := f.payment.base
	ctx := t.Context()
	startDiscount(t, base, base.admin, discountRule(base, "Supplier quantity floor", 50, discounts.ScopeCategory, func(d *discounts.Definition) { d.Category = discounts.CategoryShop }))
	f.provider.quote.Quantity, f.provider.quote.TotalCost = "2", "20.0051"
	f.provider.result.Quantity, f.provider.result.Cost = "2", "20.0051"
	quote, err := f.shop.QuoteSupplier(ctx, base.buyer, base.game.Slug, f.product.ID, f.product.CurrentRelease, "2")
	if err != nil || quote.OriginalMinor != "2468" || quote.AmountMinor != "2001" || quote.Discount == nil || quote.Discount.PercentOff != 18 {
		t.Fatalf("quantity-two quote must floor the exact total, rounding cost upward: %+v %v", quote, err)
	}
	reserved, err := f.shop.ReserveSupplier(ctx, base.buyer, base.game.Slug, f.product.ID, f.acceptance(quote))
	if err != nil || reserved.Purchase.SupplierQuantity != "2" {
		t.Fatal("quantity-two purchase must retain its supplier quantity:", err)
	}
	detail, err := base.store.Get(ctx, base.buyer, reserved.OrderID, false)
	if err != nil || detail.Contract == nil || detail.Contract.Data.AmountMinor != "2001" || detail.Contract.Data.SubtotalMinor != "2468" {
		t.Fatal("quantity-two contract must persist the exact cost-bounded total:", err)
	}
	attempt := f.payment.start(t, detail)
	f.payment.issue(t, attempt)
	if receipt := f.payment.reconcile(t, f.payment.paidEvidence(t, attempt, "995", "20.01")); receipt.State != "settled" {
		t.Fatal("the exact quantity-two contract must settle:", receipt.Issue)
	}
	purchase, err := base.auth.client.SupplierPurchase.Query().Where(supplierpurchase.OrderIDEQ(reserved.OrderID)).Only(ctx)
	if err != nil || purchase.AmountMinor != "2001" || purchase.MaximumCost != "20.0051" || purchase.Quantity != "2" {
		t.Fatal("supplier purchase must bind the exact quantity, cost and payable:", err)
	}
	if err = f.worker.Dispatch(ctx, purchase.ID); err != nil || f.provider.calls.Load() != 1 {
		t.Fatal("synthetic quantity-two delivery must accept its paid contract:", err)
	}
}

func TestDiscountRefreshSupplierBelowFreshCostRefusesOnlyNewQuotes(t *testing.T) {
	f := nexusCheckoutFixture(t, false)
	base := f.payment.base
	ctx := t.Context()
	issued := f.quote(t)
	prior, err := base.auth.client.SupplierQuote.Get(ctx, issued.ID)
	if err != nil {
		t.Fatal(err)
	}
	priorData, err := json.Marshal(prior.Data)
	if err != nil {
		t.Fatal(err)
	}
	for _, campaign := range []bool{false, true} {
		if campaign {
			startDiscount(t, base, base.admin, discountRule(base, "Below-cost campaign", 50, discounts.ScopeCategory, func(d *discounts.Definition) { d.Category = discounts.CategoryShop }))
		}
		for _, cost := range []suppliers.Decimal{"12.3401", "20", "0", "unreadable"} {
			f.provider.quote.TotalCost = cost
			if _, err = f.shop.QuoteSupplier(ctx, base.buyer, base.game.Slug, f.product.ID, f.product.CurrentRelease, "1"); !errors.Is(err, shop.ErrConflict) {
				t.Fatalf("new override quote must fail closed on fresh cost %q (campaign=%t): %v", cost, campaign, err)
			}
		}
	}
	if count, countErr := base.auth.client.SupplierQuote.Query().Count(ctx); countErr != nil || count != 1 {
		t.Fatal("refused pricing must not create a supplier quote", count, countErr)
	}
	if count, countErr := base.auth.client.Order.Query().Count(ctx); countErr != nil || count != 0 {
		t.Fatal("refused pricing must not create an order", count, countErr)
	}
	if count, countErr := base.auth.client.OrderContract.Query().Count(ctx); countErr != nil || count != 0 {
		t.Fatal("refused pricing must not create a contract", count, countErr)
	}
	current, err := base.auth.client.SupplierQuote.Get(ctx, issued.ID)
	if err != nil {
		t.Fatal(err)
	}
	currentData, err := json.Marshal(current.Data)
	if err != nil || string(currentData) != string(priorData) || current.AmountMinor != prior.AmountMinor || !current.ExpiresAt.Equal(prior.ExpiresAt) {
		t.Fatal("fresh pricing failure must leave the issued quote byte-for-byte unchanged", err)
	}
	// The saved quote remains a promise at its original observed supplier cost.
	f.provider.quote.TotalCost = "20"
	reserved, err := f.shop.ReserveSupplier(ctx, base.buyer, base.game.Slug, f.product.ID, f.acceptance(issued))
	if err != nil {
		t.Fatal("already-issued supplier quote must remain acceptable", err)
	}
	detail, err := base.store.Get(ctx, base.buyer, reserved.OrderID, false)
	if err != nil || detail.Contract == nil || detail.Contract.Data.AmountMinor != "1234" {
		t.Fatal("acceptance keeps the previously issued price", err)
	}
}

func TestDiscountRefreshBoughtFirstBelowPaidCostRefusesOnlyNewReservations(t *testing.T) {
	for _, campaign := range []bool{false, true} {
		t.Run(fmt.Sprintf("campaign-%t", campaign), func(t *testing.T) {
			f := resaleDB(t, "buy_first")
			ctx := t.Context()
			refreshSellerObligation(t, f)
			payout, err := f.base.auth.client.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(f.offer.ID)).Only(ctx)
			if err != nil {
				t.Fatal(err)
			}
			if _, err = f.base.auth.client.MoneyTransfer.UpdateOneID(payout.ID).SetState("confirmed").Save(ctx); err != nil {
				t.Fatal(err)
			}
			f.publish(t)
			input := f.reserveInput()
			reserved, err := f.resale.Reserve(ctx, f.base.buyer, f.listing.ID, input)
			if err != nil {
				t.Fatal(err)
			}
			before, err := f.base.auth.client.OrderContract.Get(ctx, reserved.Contract.ID)
			if err != nil {
				t.Fatal(err)
			}
			beforeData, err := json.Marshal(before.Data)
			if err != nil {
				t.Fatal(err)
			}
			// An isolated proof-read failure must not prevent recovery of an
			// already reserved immutable agreement. Restore it before new actions.
			offer, err := f.base.auth.client.SellerOffer.Get(ctx, f.offer.ID)
			if err != nil {
				t.Fatal(err)
			}
			if _, err = f.base.auth.db.ExecContext(ctx, "UPDATE seller_offers SET data=JSON_REMOVE(data,'$.commission') WHERE id=?", offer.ID); err != nil {
				t.Fatal(err)
			}
			again, err := f.resale.Reserve(ctx, f.base.buyer, f.listing.ID, input)
			if err != nil || again.Order.ID != reserved.Order.ID || again.Contract.Data.AmountMinor != "1234" {
				t.Fatal("idempotent active reservation must keep its prior contract", err)
			}
			offerData, err := json.Marshal(offer.Data)
			if err != nil {
				t.Fatal(err)
			}
			if _, err = f.base.auth.db.ExecContext(ctx, "UPDATE seller_offers SET data=? WHERE id=?", string(offerData), offer.ID); err != nil {
				t.Fatal(err)
			}
			if _, err = f.base.store.Transition(ctx, f.base.buyer, reserved.Order.ID, "cancel", false, orders.Action{Version: reserved.Order.Version}); err != nil {
				t.Fatal(err)
			}
			listing, err := f.base.auth.client.AccountListing.Get(ctx, f.listing.ID)
			if err != nil {
				t.Fatal(err)
			}
			product := resaleProduct()
			lowPrice, err := accountpricing.BuyerPrice("500")
			if err != nil {
				t.Fatal(err)
			}
			product.Commission, product.AmountMinor = &lowPrice, lowPrice.TotalMinor
			f.listing, err = f.resale.ChangeListing(ctx, f.base.admin, listing.ID, "publish", resale.ListingInput{Version: listing.Version, Product: product, PublicReviewed: true})
			if err != nil {
				t.Fatal(err)
			}
			if campaign {
				startDiscount(t, f.base, f.base.admin, discountRule(f.base, "Below paid-cost campaign", 50, discounts.ScopeCategory, func(d *discounts.Definition) { d.Category = discounts.CategoryAccounts }))
			}
			preview, err := discountStore(f.base).Preview(ctx, f.base.admin, discountmanager.PreviewInput{Definition: discountRule(f.base, "Below-cost staff preview", 50, discounts.ScopeCategory, func(d *discounts.Definition) { d.Category = discounts.CategoryAccounts })})
			if err != nil || len(preview.Items) != 1 {
				t.Fatalf("staff must receive the persisted below-cost listing: %+v %v", preview, err)
			}
			item := preview.Items[0]
			if item.Target.ID != f.listing.ID || item.AmountMinor != lowPrice.TotalMinor || item.WithMinor != lowPrice.TotalMinor || item.Outcome != discountmanager.OutcomeLimited || item.FloorReason != discounts.FloorPurchaseCost || item.FloorMinor != "1057" || item.PercentOff != 0 {
				t.Fatalf("preview must expose price-review metadata without increasing the published amount: %+v", item)
			}
			newInput := f.reserveInput()
			newInput.ExpectedAmount = lowPrice.TotalMinor
			if _, err = f.resale.Reserve(ctx, f.base.buyer, f.listing.ID, newInput); !errors.Is(err, resale.ErrConflict) {
				t.Fatal("new payable below recorded paid cost must be refused", err)
			}
			if count, countErr := f.base.auth.client.Order.Query().Count(ctx); countErr != nil || count != 1 {
				t.Fatal("refusal must not create another order", count, countErr)
			}
			if count, countErr := f.base.auth.client.OrderContract.Query().Count(ctx); countErr != nil || count != 1 {
				t.Fatal("refusal must not create another contract", count, countErr)
			}
			if count, countErr := f.base.auth.client.AccountReservation.Query().Count(ctx); countErr != nil || count != 1 {
				t.Fatal("refusal must not create another reservation", count, countErr)
			}
			after, err := f.base.auth.client.OrderContract.Get(ctx, reserved.Contract.ID)
			if err != nil {
				t.Fatal(err)
			}
			afterData, err := json.Marshal(after.Data)
			if err != nil || string(beforeData) != string(afterData) {
				t.Fatal("new below-cost listing must not rewrite the historical contract", err)
			}
		})
	}
}

func TestDiscountRefreshBoughtFirstPaidCostIsPersistedFloor(t *testing.T) {
	f := resaleDB(t, "buy_first")
	ctx := t.Context()
	raw, err := json.Marshal(map[string]string{"offer_id": f.offer.ID})
	if err != nil {
		t.Fatal(err)
	}
	if err = f.store.SellerObligationHandler()(ctx, jobs.Job{Payload: raw}); err != nil {
		t.Fatal(err)
	}
	payout, err := f.base.auth.client.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(f.offer.ID)).Only(ctx)
	if err != nil || payout.Amount != "10.570000" {
		t.Fatal("synthetic accepted purchase cost:", err)
	}
	// Seed only the isolated fixture's independently confirmed payment state.
	// Actual outgoing confirmation is covered by resale payout scenarios.
	if _, err = f.base.auth.client.MoneyTransfer.UpdateOneID(payout.ID).SetState("confirmed").Save(ctx); err != nil {
		t.Fatal(err)
	}
	f.publish(t)
	rule := startDiscount(t, f.base, f.base.admin, discountRule(f.base, "Bought-first floor", 90, discounts.ScopeCategory, func(d *discounts.Definition) { d.Category = discounts.CategoryAccounts }))
	public, err := f.resale.Published(ctx, f.listing.ID)
	if err != nil || public.Price == nil || public.Price.AmountMinor != "1057" || public.Price.Discount == nil || public.Price.Discount.PercentOff != 14 {
		t.Fatalf("the buyer total must not fall below the paid USD net: %+v %v", public.Price, err)
	}
	listing, err := f.base.auth.client.AccountListing.Get(ctx, f.listing.ID)
	if err != nil || listing.BrowseAmountMinor == nil || *listing.BrowseAmountMinor != 1057 {
		t.Fatal("browse must use the same purchase-cost floor:", err)
	}
	input := f.reserveInput()
	input.ExpectedAmount, input.ExpectedDiscount = "1057", discountToken(rule)
	detail, err := f.resale.Reserve(ctx, f.base.buyer, f.listing.ID, input)
	if err != nil || detail.Contract == nil || detail.Contract.Data.AmountMinor != "1057" {
		t.Fatal("reservation must capture the same purchase-cost floor:", err)
	}
	staff, err := f.base.store.Get(ctx, f.base.admin, detail.Order.ID, true)
	if err != nil || staff.Contract.Data.PriceAdjustment == nil || staff.Contract.Data.PriceAdjustment.FloorReason != discounts.FloorPurchaseCost {
		t.Fatal("staff contract retains the immutable purchase-cost evidence:", err)
	}
	if _, err = f.base.store.Transition(ctx, f.base.buyer, detail.Order.ID, "cancel", false, orders.Action{Version: detail.Order.Version}); err != nil {
		t.Fatal(err)
	}
	listing, err = f.base.auth.client.AccountListing.Get(ctx, f.listing.ID)
	if err != nil {
		t.Fatal(err)
	}
	product := resaleProduct()
	product.Description += " Revised public description."
	if _, err = f.resale.ChangeListing(ctx, f.base.admin, listing.ID, "publish", resale.ListingInput{Version: listing.Version, Product: product, PublicReviewed: true}); err != nil {
		t.Fatal(err)
	}
	public, err = f.resale.Published(ctx, listing.ID)
	if err != nil || public.Price == nil || public.Price.AmountMinor != "1057" {
		t.Fatal("republication must not erase the actual purchase-cost floor:", err)
	}
	// A missing USD basis cannot be guessed from a crypto amount.
	executeSQL(t, f.base.auth.db, "UPDATE seller_offers SET data=JSON_REMOVE(data,'$.commission') WHERE id=?", f.offer.ID)
	public, err = f.resale.Published(ctx, listing.ID)
	if err != nil || public.Price == nil || public.Price.AmountMinor != "1234" || public.Price.Discount != nil {
		t.Fatal("missing purchase-cost basis must keep the undiscounted price:", err)
	}
	if amount, parseErr := strconv.ParseInt(staff.Contract.Data.AmountMinor, 10, 64); parseErr != nil || amount < 1057 {
		t.Fatal("historical contract has invalid or below-cost amount", parseErr)
	}
}

func TestDiscountRefreshAlteredValidSellerPayoutOnlyHoldsPayout(t *testing.T) {
	for _, alteredField := range []string{"rate", "base", "contract_adjustment"} {
		t.Run(alteredField, func(t *testing.T) {
			f, pending := sellerDiscountSetup(t)
			ctx := t.Context()
			live, err := f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, "approve", resale.SellerDiscountChange{Version: pending.Version})
			if err != nil {
				t.Fatal(err)
			}
			payload, err := json.Marshal(map[string]string{"offer_id": f.offer.ID})
			if err != nil {
				t.Fatal(err)
			}
			if err = f.store.SellerObligationHandler()(ctx, jobs.Job{Payload: payload}); err != nil {
				t.Fatal(err)
			}
			public, err := f.resale.Published(ctx, f.listing.ID)
			if err != nil {
				t.Fatal(err)
			}
			input := f.reserveInput()
			input.ExpectedAmount, input.ExpectedDiscount = "1110", public.Price.Discount.Token
			detail, err := f.resale.Reserve(ctx, f.base.buyer, f.listing.ID, input)
			if err != nil {
				t.Fatal(err)
			}
			attempt := f.start(t, detail)
			f.issue(t, attempt)
			if alteredField == "contract_adjustment" {
				executeSQL(t, f.base.auth.db, "UPDATE order_contracts SET data=JSON_SET(data,'$.price_adjustment.amount_off_minor','1') WHERE id=?", detail.Contract.ID)
			} else {
				row, getErr := f.base.auth.client.SellerDiscount.Get(ctx, live.ID)
				if getErr != nil {
					t.Fatal(getErr)
				}
				figures, decodeErr := discounts.DecodeSeller(row.Data)
				if decodeErr != nil {
					t.Fatal(decodeErr)
				}
				base, rate := figures.Seller.BaseMinor, figures.Seller.Rate
				if alteredField == "rate" {
					rate = "2"
				} else {
					base = "1100"
				}
				figures.Seller, err = accountpricing.SellerPrice(base, rate, figures.Seller.RateSource, figures.Seller.QuotedAt)
				if err != nil || !figures.Seller.Valid(figures.Seller.NetAmount) {
					t.Fatal("altered fixture must remain internally valid", err)
				}
				data, marshalErr := json.Marshal(figures)
				if marshalErr != nil {
					t.Fatal(marshalErr)
				}
				executeSQL(t, f.base.auth.db, "UPDATE seller_discounts SET data=? WHERE id=?", string(data), live.ID)
			}
			if receipt := f.reconcile(t, f.paidEvidence(t, attempt, "996", "11.10")); receipt.State != "settled" {
				t.Fatal("invalid payout provenance must never block buyer settlement:", receipt.Issue)
			}
			payout, err := f.base.auth.client.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(f.offer.ID)).Only(ctx)
			if err != nil || payout.Amount != "10.570000" || payout.Version != 1 {
				t.Fatal("unproven payout figures must leave the obligation unchanged", err)
			}
			offer, err := f.base.auth.client.SellerOffer.Get(ctx, f.offer.ID)
			if err != nil {
				t.Fatal(err)
			}
			if _, _, err = resale.EffectiveTerms(ctx, f.base.auth.client, offer); !errors.Is(err, resale.ErrConflict) {
				t.Fatal("payout eligibility must fail closed on the same mismatch", err)
			}
			if count, countErr := f.base.auth.client.AuthAudit.Query().Where(authaudit.ActionEQ("payments.seller_discount_payout_held")).Count(ctx); countErr != nil || count != 1 {
				t.Fatal("finance must receive one held-payout audit", count, countErr)
			}
		})
	}
}
