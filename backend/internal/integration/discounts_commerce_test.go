//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/authaudit"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/transferevent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
)

// paidEvidence is provider evidence for an exact discounted total.
func (f *paymentFixture) paidEvidence(t *testing.T, a payments.Attempt, id, usd string) nowpayments.Payment {
	t.Helper()
	p := f.evidence(t, a, id, "finished", usd+"000001")
	p.PriceAmount, p.PayAmount = nowpayments.Decimal(usd), nowpayments.Decimal(usd+"000001")
	return p
}

func TestDiscountShopQuantityPriceReserveAndPaidDelivery(t *testing.T) {
	f, store, product, input := shopPurchaseFixture(t)
	ctx := t.Context()
	rule := startDiscount(t, f.base, f.base.admin, discountRule(f.base, "Shop week", 15, discounts.ScopeCategory, func(d *discounts.Definition) { d.Category = discounts.CategoryShop }))
	published, err := store.Published(ctx, f.base.game.Slug, product.ID)
	if err != nil {
		t.Fatal(err)
	}
	// 1234 at 15%: the saving 185.1 rounds up to 186 in the customer's favour.
	if p := published.Prices["fixture"]; p.AmountMinor != "1048" || p.OriginalMinor != "1234" || p.Discount == nil || p.Discount.PercentOff != 15 || published.From == nil || published.MaxPercentOff != 15 {
		t.Fatalf("published prices %+v", published)
	}
	quantity, err := store.Price(ctx, f.base.game.Slug, product.ID, "fixture", 2)
	if err != nil || quantity.Price.AmountMinor != "2097" || quantity.Price.OriginalMinor != "2468" || len(quantity.Lines) != 2 || quantity.Lines[1].AmountMinor != "-371" {
		t.Fatalf("quantity price %+v %v", quantity, err)
	}
	if _, err = store.Price(ctx, f.base.game.Slug, product.ID, "fixture", 3); err == nil {
		t.Fatal("quantity outside the variant bounds must be refused")
	}
	input.Quantity, input.ExpectedAmount = 2, "2468"
	if _, err = store.Reserve(ctx, f.base.buyer, f.base.game.Slug, product.ID, input); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("the list total is stale while a discount runs:", err)
	}
	input.RequestKey, input.ExpectedAmount, input.ExpectedDiscount = uuid.NewString(), "2097", discountToken(rule)
	reserved, err := store.Reserve(ctx, f.base.buyer, f.base.game.Slug, product.ID, input)
	if err != nil || reserved.Purchase.AmountMinor != "2468" || reserved.Purchase.PayableMinor != "2097" || reserved.Purchase.Payable() != "2097" {
		t.Fatal("the purchase keeps the list total and the payable discounted total", err)
	}
	detail, err := f.base.store.Get(ctx, f.base.buyer, reserved.OrderID, false)
	if err != nil || detail.Contract.Data.AmountMinor != "2097" || detail.Contract.Data.SubtotalMinor != "2468" || detail.Contract.Data.PriceAdjustment == nil {
		t.Fatal("contract", err)
	}
	attempt := f.start(t, detail)
	f.issue(t, attempt)
	if record := f.reconcile(t, f.paidEvidence(t, attempt, "991", "20.97")); record.State != "settled" {
		t.Fatal("the discounted total settles exactly:", record.Issue)
	}
	// Staff delivery accepts the payment because it matches the payable total.
	deliveryChange(t, f, store, reserved.OrderID, "claim", "")
}

func TestDiscountPlayoraAccountPriceBrowseAndReservation(t *testing.T) {
	f := resaleDraftDB(t, "consignment", false)
	ctx := t.Context()
	f.publish(t)
	owned := f.playoraListing(t)
	rule := startDiscount(t, f.base, f.base.admin, discountRule(f.base, "Account days", 10, discounts.ScopeCategory, func(d *discounts.Definition) { d.Category = discounts.CategoryAccounts }))
	public, err := f.resale.Published(ctx, owned.ID)
	if err != nil {
		t.Fatal(err)
	}
	b := public.PriceBreakdown
	// Base 11.75 + 5% = 12.34. 10% off the total targets 11.10: base 10.57 + fee 0.53.
	if public.Price == nil || public.Price.AmountMinor != "1110" || public.Price.Discount == nil || b == nil || b.DiscountedBaseMinor != "1057" || b.DiscountedFeeMinor != "53" || b.DiscountMinor != "118" || b.SavingMinor != "124" || b.TotalMinor != "1110" || b.OriginalTotalMinor != "1234" {
		t.Fatalf("PLAYORA account price %+v %+v", public.Price, b)
	}
	seller, err := f.resale.Published(ctx, f.listing.ID)
	if err != nil || seller.Price == nil || seller.Price.Discount != nil || seller.Price.AmountMinor != "1234" {
		t.Fatal("seller-owned listings are never discounted by staff rules", err)
	}
	raw, err := json.Marshal(public)
	if err != nil || jsonContains(raw, "Account days") || jsonContains(raw, "playora") {
		t.Fatal("public account data names no rule or ownership", err)
	}
	rows, _, err := f.resale.BrowseFiltered(ctx, resale.BrowseFilters{Currency: "USD", Sort: "price_asc"})
	if err != nil || len(rows) != 2 || rows[0].ID != owned.ID {
		t.Fatal("price sorting follows the discounted total", err)
	}
	cheap, _, err := f.resale.BrowseFiltered(ctx, resale.BrowseFilters{Currency: "USD", MaxMinor: "1200"})
	if err != nil || len(cheap) != 1 || cheap[0].ID != owned.ID {
		t.Fatal("the maximum-price filter follows the discounted total", err)
	}
	input := resale.ReserveInput{RequestKey: uuid.NewString(), ReleaseID: owned.ReleaseID, ExpectedAmount: "1110", Currency: "USD", AcceptTerms: true, TermsVersion: f.base.auth.cfg.TermsVersion}
	if _, err = f.resale.Reserve(ctx, f.base.buyer, owned.ID, input); !errors.Is(err, resale.ErrConflict) {
		t.Fatal("the discount token must be echoed:", err)
	}
	input.ExpectedDiscount = discountToken(rule)
	detail, err := f.resale.Reserve(ctx, f.base.buyer, owned.ID, input)
	if err != nil {
		t.Fatal(err)
	}
	c := detail.Contract.Data
	if c.AmountMinor != "1110" || c.SubtotalMinor != "1234" || c.AccountPrice == nil || c.AccountPrice.TotalMinor != "1234" || c.AccountDiscounted == nil || c.AccountDiscounted.BaseMinor != "1057" || c.PriceAdjustment == nil || c.PriceAdjustment.Source != "" {
		t.Fatalf("account contract %+v", c)
	}
}

func jsonContains(raw []byte, value string) bool { return strings.Contains(string(raw), value) }

func sellerDiscountSetup(t *testing.T) (*resaleFixture, resale.SellerDiscountView) {
	t.Helper()
	f := resaleDB(t, "consignment")
	ctx := t.Context()
	f.publish(t)
	seller := f.intake.buyer
	submission := sellerSubmission(t, f)
	state, err := f.resale.SellerDiscounts(ctx, seller, submission)
	if err != nil || !state.Eligible || state.BuyerTotal != "1234" || state.NetAmount != "10.570000" {
		t.Fatalf("seller state %+v %v", state, err)
	}
	if _, err = f.resale.SellerDiscounts(ctx, f.base.buyer, submission); err == nil {
		t.Fatal("another customer cannot read the seller's discount")
	}
	preview, err := f.resale.PreviewSellerDiscount(ctx, seller, submission, resale.SellerDiscountInput{Percent: 10})
	if err != nil {
		t.Fatal(err)
	}
	// The seller's new base 10.57 keeps the 10% commission at the original rate.
	if preview.Approved.BuyerTotalMinor != "1110" || preview.Approved.BaseMinor != "1057" || preview.Approved.NetMinor != "951" || preview.Approved.NetAmount != "9.510000" || preview.Now.NetAmount != "10.570000" || preview.Approved.CommissionMinor != "" {
		t.Fatalf("seller preview %+v", preview)
	}
	request := resale.SellerDiscountRequest{RequestKey: uuid.NewString(), Percent: 10, PreviewHash: preview.PreviewHash}
	var invalid *catalog.Invalid
	if _, err = f.resale.RequestSellerDiscount(ctx, seller, submission, request); !errors.As(err, &invalid) {
		t.Fatal("explicit consent is required:", err)
	}
	request.Consent = true
	stale := request
	stale.PreviewHash = "stale"
	if _, err = f.resale.RequestSellerDiscount(ctx, seller, submission, stale); !errors.Is(err, resale.ErrConflict) {
		t.Fatal("the consented figures must match the server preview:", err)
	}
	pending, err := f.resale.RequestSellerDiscount(ctx, seller, submission, request)
	if err != nil || pending.State != discounts.SellerPending || pending.ExpiresAt == nil {
		t.Fatal(err)
	}
	second := request
	second.RequestKey = uuid.NewString()
	if _, err = f.resale.RequestSellerDiscount(ctx, seller, submission, second); !errors.Is(err, resale.ErrConflict) {
		t.Fatal("one pending request per listing:", err)
	}
	if _, err = f.resale.PreviewSellerDiscount(ctx, f.base.buyer, submission, resale.SellerDiscountInput{Percent: 10}); err == nil {
		t.Fatal("only the listing's seller may request a discount")
	}
	queue, err := f.resale.SellerDiscountQueue(ctx, f.base.admin, "", "")
	if err != nil || queue.PendingCount != 1 || queue.Items[0].Figures.Approved.CommissionMinor != "159" {
		t.Fatal("staff see the request and PLAYORA's commission", err)
	}
	return f, pending
}

func TestSellerDiscountHoldApprovalCaptureAndPayoutAmendment(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	// A buyer reservation puts the request on hold.
	held, err := f.resale.Reserve(ctx, f.base.buyer, f.listing.ID, f.reserveInput())
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, "approve", resale.SellerDiscountChange{Version: pending.Version}); !errors.Is(err, resale.ErrConflict) {
		t.Fatal("approval is refused while a buyer holds the account:", err)
	}
	if _, err = f.base.store.Transition(ctx, f.base.buyer, held.Order.ID, "cancel", false, orders.Action{Version: held.Order.Version}); err != nil {
		t.Fatal(err)
	}
	var invalid *catalog.Invalid
	if _, err = f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, "reject", resale.SellerDiscountChange{Version: pending.Version, Note: "short"}); !errors.As(err, &invalid) {
		t.Fatal("a rejection needs a reason for the seller:", err)
	}
	live, err := f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, "approve", resale.SellerDiscountChange{Version: pending.Version})
	if err != nil || live.View != "live" {
		t.Fatal(err)
	}
	public, err := f.resale.Published(ctx, f.listing.ID)
	if err != nil || public.Price == nil || public.Price.AmountMinor != "1110" || public.Price.Discount == nil || public.Price.Discount.EndsAt != nil {
		t.Fatal("the approved seller price is public", err)
	}
	raw, err := json.Marshal(public)
	if err != nil || strings.Contains(string(raw), `"source"`) {
		t.Fatal("buyers never see who funds a discount", err)
	}
	// The seller's obligation exists from offer acceptance at the original amount.
	payload, err := json.Marshal(map[string]string{"offer_id": f.offer.ID})
	if err != nil {
		t.Fatal(err)
	}
	if err = f.store.SellerObligationHandler()(ctx, jobs.Job{Payload: payload}); err != nil {
		t.Fatal(err)
	}
	input := f.reserveInput()
	input.ExpectedAmount, input.ExpectedDiscount = "1110", public.Price.Discount.Token
	detail, err := f.resale.Reserve(ctx, f.base.buyer, f.listing.ID, input)
	if err != nil || detail.Contract.Data.AmountMinor != "1110" || detail.Contract.Data.PriceAdjustment == nil || detail.Contract.Data.PriceAdjustment.Source != "" {
		t.Fatal("the reservation captures the seller price without attribution", err)
	}
	staff, err := f.base.store.Get(ctx, f.base.admin, detail.Order.ID, true)
	if err != nil || staff.Contract.Data.PriceAdjustment.Source != "seller" || staff.Contract.Data.PriceAdjustment.DiscountID != pending.ID {
		t.Fatal("staff see the seller attribution", err)
	}
	attempt := f.start(t, detail)
	f.issue(t, attempt)
	if record := f.reconcile(t, f.paidEvidence(t, attempt, "992", "11.10")); record.State != "settled" {
		t.Fatal(record.Issue)
	}
	transfer, err := f.base.auth.client.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(f.offer.ID)).Only(ctx)
	if err != nil || transfer.Amount != "9.510000" || transfer.Version != 2 {
		t.Fatal("paid settlement amends the uncommitted payout to the consented amount", err)
	}
	amended, err := f.base.auth.client.TransferEvent.Query().Where(transferevent.TransferIDEQ(transfer.ID), transferevent.ActionEQ("amount_amended")).Count(ctx)
	if err != nil || amended != 1 {
		t.Fatal("the amendment is recorded once", amended, err)
	}
	offer, err := f.base.auth.client.SellerOffer.Get(ctx, f.offer.ID)
	if err != nil {
		t.Fatal(err)
	}
	terms, applied, err := resale.EffectiveTerms(ctx, f.base.auth.client, offer)
	if err != nil || applied == nil || terms.Amount != "9.510000" || terms.Commission.NetMinor != "951" {
		t.Fatal("payout eligibility reads the effective terms", err)
	}
	original, err := json.Marshal(offer.Data)
	if err != nil || !strings.Contains(string(original), "10.570000") {
		t.Fatal("the accepted offer itself is never rewritten", err)
	}
}

func TestSellerDiscountInconsistentFiguresNeverBlockSettlement(t *testing.T) {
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
	executeSQL(t, f.base.auth.db, "UPDATE seller_discounts SET data=JSON_SET(data,'$.original_seller.net_minor','1') WHERE id=?", live.ID)
	attempt := f.start(t, detail)
	f.issue(t, attempt)
	if record := f.reconcile(t, f.paidEvidence(t, attempt, "993", "11.10")); record.State != "settled" {
		t.Fatal("the buyer's settlement is never blocked:", record.Issue)
	}
	transfer, err := f.base.auth.client.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(f.offer.ID)).Only(ctx)
	if err != nil || transfer.Amount != "10.570000" {
		t.Fatal("inconsistent figures leave the payout unchanged", err)
	}
	held, err := f.base.auth.client.AuthAudit.Query().Where(authaudit.ActionEQ("payments.seller_discount_payout_held")).Count(ctx)
	if err != nil || held != 1 {
		t.Fatal("the held payout is recorded for finance review", held, err)
	}
}

func TestSellerDiscountWithdrawRemoveAndExpiry(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	seller := f.intake.buyer
	withdrawn, err := f.resale.ChangeSellerDiscount(ctx, seller, pending.ID, "withdraw", resale.SellerDiscountChange{Version: pending.Version})
	if err != nil || withdrawn.State != discounts.SellerWithdrawn {
		t.Fatal(err)
	}
	submission := sellerSubmission(t, f)
	preview, err := f.resale.PreviewSellerDiscount(ctx, seller, submission, resale.SellerDiscountInput{Percent: 20})
	if err != nil {
		t.Fatal(err)
	}
	request, err := f.resale.RequestSellerDiscount(ctx, seller, submission, resale.SellerDiscountRequest{RequestKey: uuid.NewString(), Percent: 20, PreviewHash: preview.PreviewHash, Consent: true})
	if err != nil {
		t.Fatal(err)
	}
	// 72 hours of reviewable time without a reservation expires the request.
	f.base.auth.clock.Add(73 * 3600)
	state, err := f.resale.SellerDiscounts(ctx, seller, submission)
	if err != nil || len(state.History) == 0 || state.Pending != nil {
		t.Fatal("an unanswered request expires", err)
	}
	expired := false
	for _, entry := range state.History {
		expired = expired || entry.ID == request.ID && entry.View == discounts.SellerExpired
	}
	if !expired {
		t.Fatal("the expired request is shown as expired")
	}
}

func sellerSubmission(t *testing.T, f *resaleFixture) string {
	t.Helper()
	row, err := f.base.auth.client.AccountListing.Get(t.Context(), f.listing.ID)
	if err != nil || row.SubmissionID == nil {
		t.Fatal("seller listing has a submission", err)
	}
	return *row.SubmissionID
}

func TestSellerDiscountRemovalKeepsReservedBuyerPrice(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	seller := f.intake.buyer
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
	// Removing needs one recent verification factor.
	f.base.auth.clock.Add(int64(identity.RecentTTL/time.Second) + 1)
	if _, err = f.resale.ChangeSellerDiscount(ctx, seller, live.ID, "remove", resale.SellerDiscountChange{Version: live.Version}); !errors.Is(err, identity.ErrRecent) {
		t.Fatal("removal needs recent verification:", err)
	}
	f.base.auth.clock.Add(-int64(identity.RecentTTL/time.Second) - 1)
	removed, err := f.resale.ChangeSellerDiscount(ctx, seller, live.ID, "remove", resale.SellerDiscountChange{Version: live.Version})
	if err != nil || removed.State != discounts.SellerRemoved {
		t.Fatal(err)
	}
	// The reserved buyer keeps the captured price and the payout still follows it.
	attempt := f.start(t, detail)
	if attempt.AmountMinor != "1110" {
		t.Fatal("the reserved buyer keeps the discounted price", attempt.AmountMinor)
	}
	f.issue(t, attempt)
	if record := f.reconcile(t, f.paidEvidence(t, attempt, "994", "11.10")); record.State != "settled" {
		t.Fatal(record.Issue)
	}
	transfer, err := f.base.auth.client.MoneyTransfer.Query().Where(moneytransfer.SellerOfferIDEQ(f.offer.ID)).Only(ctx)
	if err != nil || transfer.Amount != "9.510000" {
		t.Fatal("the payout follows the price the buyer paid", err)
	}
}

func TestSellerDiscountAmendedPayoutPassesEligibility(t *testing.T) {
	f, pending := sellerDiscountSetup(t)
	ctx := t.Context()
	if _, err := f.resale.DecideSellerDiscount(ctx, f.base.admin, pending.ID, "approve", resale.SellerDiscountChange{Version: pending.Version}); err != nil {
		t.Fatal(err)
	}
	raw, err := json.Marshal(map[string]string{"offer_id": f.offer.ID})
	if err != nil {
		t.Fatal(err)
	}
	if err = f.store.SellerObligationHandler()(ctx, jobs.Job{Payload: raw}); err != nil {
		t.Fatal(err)
	}
	transfers, err := f.store.SellerPayouts(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || len(transfers) != 1 || transfers[0].Amount != "10.570000" {
		t.Fatal("the obligation starts at the accepted amount", err)
	}
	payout, err := f.store.ConfirmSellerRecipient(ctx, f.base.other, transfers[0].ID, payments.RecipientInput{Version: transfers[0].Version, Address: "synthetic-discount-recipient", Accept: true})
	if err != nil {
		t.Fatal(err)
	}
	public, err := f.resale.Published(ctx, f.listing.ID)
	if err != nil {
		t.Fatal(err)
	}
	input := f.reserveInput()
	input.ExpectedAmount, input.ExpectedDiscount = "1110", public.Price.Discount.Token
	d, err := f.resale.Reserve(ctx, f.base.buyer, f.listing.ID, input)
	if err != nil {
		t.Fatal(err)
	}
	a := f.start(t, d)
	f.issue(t, a)
	if record := f.reconcile(t, f.paidEvidence(t, a, "995", "11.10")); record.State != "settled" {
		t.Fatal(record.Issue)
	}
	// A verified recipient is still uncommitted: the amendment applies.
	transfers, err = f.store.SellerPayouts(ctx, f.base.other, f.offer.SubmissionID, false)
	if err != nil || transfers[0].Amount != "9.510000" || transfers[0].SellerAgreement == nil || transfers[0].SellerAgreement.SellerDiscountPercent != 10 || transfers[0].SellerAgreement.OriginalTerms == nil || transfers[0].SellerAgreement.OriginalTerms.Amount != "10.570000" {
		t.Fatal("the seller sees the amended payout beside the original agreement", err)
	}
	f.store.ConfigureOutgoing(&outgoingFixture{}, true)
	now := time.Unix(f.base.auth.clock.Load(), 0)
	secret, err := f.resale.SubmitDeliverySecret(ctx, f.base.admin, d.Order.ID, resale.SecretInput{RequestKey: uuid.NewString(), Value: []byte("synthetic discounted consignment handoff"), ExpiresAt: now.Add(72 * time.Hour)})
	if err != nil {
		t.Fatal(err)
	}
	delivery, err := f.resale.Delivery(ctx, f.base.admin, d.Order.ID, true)
	if err != nil {
		t.Fatal(err)
	}
	delivery, err = f.resale.ChangeDelivery(ctx, f.base.admin, d.Order.ID, "deliver", true, resale.DeliveryChange{Version: delivery.Version, SecretVersion: secret.Version, Instructions: "Follow the synthetic ownership transfer checklist.", Accept: true})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.resale.ChangeDelivery(ctx, f.base.buyer, d.Order.ID, "acknowledge", false, resale.DeliveryChange{Version: delivery.Version, Instructions: "I received and tested the synthetic account ownership.", Accept: true}); err != nil {
		t.Fatal(err)
	}
	f.base.auth.clock.Add(int64(169 * time.Hour / time.Second))
	now = time.Unix(f.base.auth.clock.Load(), 0)
	// A new two-factor staff sign-in after the inspection window.
	if _, err = f.base.auth.client.AuthSession.UpdateOneID(f.base.admin.Session.ID).SetAuthenticatedAt(now).SetMfaVerifiedAt(now).SetLastSeenAt(now).SetExpiresAt(now.Add(8 * time.Hour)).Save(ctx); err != nil {
		t.Fatal(err)
	}
	f.base.admin = f.base.auth.principalFromSession(t, f.base.admin)
	approved, err := f.store.SeedLegacyApproval(ctx, f.base.admin, payout.ID, "seller_payout", payments.TransferChange{Version: transfers[0].Version, Reason: "Honor the seller-consented discounted net obligation."})
	if err != nil || approved.State != "approved" || approved.Amount != "9.510000" {
		t.Fatal("eligibility accepts exactly the amended payout", err)
	}
}

// TestDiscountShopPriceSortFollowsEffectivePriceAcrossPages proves price
// sorting orders products by the discounted card price customers see, and the
// keyset cursor stays consistent across pages.
func TestDiscountShopPriceSortFollowsEffectivePriceAcrossPages(t *testing.T) {
	f, store, _, _ := shopPurchaseFixture(t)
	ctx := t.Context()
	ids := map[int]string{}
	for count := 55; count > 0; count-- {
		value := shopDefinition()
		value.Title = fmt.Sprintf("%d Diamonds · Global", count)
		value.Category = "DiscountSort"
		value.Variants[0].Region = "Global"
		value.Variants[0].UnitAmountMinor = strconv.Itoa(count * 100)
		row, err := f.base.auth.client.ShopProduct.Create().SetGameID(f.base.game.ID).SetSlug(uuid.NewString()).SetGameName(f.base.game.Configuration.Name).SetTitle(value.Title).SetDraft(shopPurchaseDocument(t, value)).SetState("published").Save(ctx)
		if err != nil {
			t.Fatal(err)
		}
		release, err := f.base.auth.client.ShopProductRelease.Create().SetProductID(row.ID).SetVersion(1).SetData(shopPurchaseDocument(t, value)).Save(ctx)
		if err != nil {
			t.Fatal(err)
		}
		if _, err = f.base.auth.client.ShopProduct.UpdateOne(row).SetCurrentRelease(release.ID).Save(ctx); err != nil {
			t.Fatal(err)
		}
		ids[count] = row.ID
	}
	browse := func(input shop.BrowseInput) []shop.PublicProduct {
		t.Helper()
		var all []shop.PublicProduct
		seen := map[string]bool{}
		for pages := 0; ; pages++ {
			page, err := store.Browse(ctx, input)
			if err != nil || pages > 3 {
				t.Fatal("browse", err)
			}
			if again, e := store.Browse(ctx, input); e != nil || len(again.Items) != len(page.Items) || again.Next != page.Next {
				t.Fatal("the same cursor must return the same page", e)
			}
			for _, item := range page.Items {
				if seen[item.ID] {
					t.Fatal("duplicate across pages")
				}
				seen[item.ID] = true
				all = append(all, item)
			}
			if page.Next == "" {
				return all
			}
			input.After = page.Next
		}
	}
	amount := func(p shop.PublicProduct) int {
		t.Helper()
		if p.From == nil || p.From.Currency != "USD" {
			t.Fatal("card without a USD price")
		}
		n, err := strconv.Atoi(p.From.AmountMinor)
		if err != nil {
			t.Fatal(err)
		}
		return n
	}
	input := shop.BrowseInput{Slug: f.base.game.Slug, Category: "DiscountSort", Method: "manual", Sort: "price_asc"}
	before := browse(input)
	if len(before) != 55 || before[53].ID != ids[54] || before[54].ID != ids[55] {
		t.Fatal("base price order")
	}
	// Half off the two most expensive products moves them onto the first page:
	// 5400 becomes 2700 and ties with the plain 2700 product, 5500 becomes 2750.
	startDiscount(t, f.base, f.base.admin, discountRule(f.base, "Top sellers", 50, discounts.ScopeItems, func(d *discounts.Definition) {
		d.Items = []discounts.Target{discounts.ShopTarget(ids[54]), discounts.ShopTarget(ids[55])}
	}))
	after := browse(input)
	if len(after) != 55 {
		t.Fatalf("got %d products", len(after))
	}
	for i := 1; i < len(after); i++ {
		if amount(after[i]) < amount(after[i-1]) {
			t.Fatalf("position %d shows %d after %d", i, amount(after[i]), amount(after[i-1]))
		}
	}
	// Ties keep the stable tie-break: fewer diamonds first, then the discounted 5500.
	if after[26].ID != ids[27] || after[27].ID != ids[54] || after[28].ID != ids[55] || after[29].ID != ids[28] {
		t.Fatal("discounted products are not where their shown prices put them")
	}
	if p := after[27].From; p.AmountMinor != "2700" || p.OriginalMinor != "5400" || p.Discount == nil || p.Discount.PercentOff != 50 {
		t.Fatalf("discounted card %+v", p)
	}
	input.Sort = "price_desc"
	desc := browse(input)
	if len(desc) != 55 || desc[0].ID != ids[53] || amount(desc[0]) != 5300 {
		t.Fatal("descending order must follow the discounted prices")
	}
	for i := 1; i < len(desc); i++ {
		if amount(desc[i]) > amount(desc[i-1]) {
			t.Fatalf("descending position %d shows %d after %d", i, amount(desc[i]), amount(desc[i-1]))
		}
	}
	orders, err := f.base.auth.client.Order.Query().Count(ctx)
	if err != nil || orders != 0 {
		t.Fatal("sorting created an order", err)
	}
}
