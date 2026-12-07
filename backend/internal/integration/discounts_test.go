//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/authaudit"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/couponclaim"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/discountrevision"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discountmanager"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
)

func discountStore(f *orderFixture) *discountmanager.Store {
	return discountmanager.New(f.auth.client, f.auth.service, func() time.Time { return time.Unix(f.auth.clock.Load(), 0) })
}

func (f *orderFixture) now() time.Time { return time.Unix(f.auth.clock.Load(), 0).UTC() }

func discountRule(f *orderFixture, name string, percent int, scope string, mutate func(*discounts.Definition)) discounts.Definition {
	d := discounts.Definition{Name: name, Percent: percent, Scope: scope, StartsAt: f.now().Add(-time.Minute)}
	if mutate != nil {
		mutate(&d)
	}
	return d
}

// startDiscount previews and activates a rule exactly as the editor does.
func startDiscount(t *testing.T, f *orderFixture, p *identity.Principal, d discounts.Definition) discountmanager.View {
	t.Helper()
	m := discountStore(f)
	preview, err := m.Preview(t.Context(), p, discountmanager.PreviewInput{Definition: d})
	if err != nil {
		t.Fatal(err)
	}
	v, err := m.Create(t.Context(), p, discountmanager.CreateInput{RequestKey: uuid.NewString(), Definition: d, PreviewHash: preview.PreviewHash, Activate: true})
	if err != nil {
		t.Fatal(err)
	}
	return v
}

func discountToken(v discountmanager.View) string {
	return discounts.Rule{ID: v.ID, Version: v.Version}.Token()
}

func TestDiscountMigrationStartupReadinessAndRollbackGuard(t *testing.T) {
	db := testDB(t)
	r := runner(t, db)
	ctx := t.Context()
	if err := r.Apply(ctx, 50); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("schema50 must not start a schema51 application")
	}
	// Schema 51 is the newest reversible version; 52 onward are forward-only.
	if err := r.Apply(ctx, 51); err != nil {
		t.Fatal(err)
	}
	// Without discounted evidence the CLI may step back over 51 and reapply.
	if err := r.Down(ctx, 1); err != nil {
		t.Fatal(err)
	}
	if err := r.Verify(ctx); err != nil || schemaHas(t, db, "discounts", "") || schemaHas(t, db, "supplier_quotes", "discount") {
		t.Fatal("the rollback must remove the schema51 discount tables and columns:", err)
	}
	if err := r.Apply(ctx, 51); err != nil {
		t.Fatal(err)
	}
	for name, seed := range map[string]string{
		"approved seller discount": "INSERT INTO seller_discounts(id,listing_id,offer_id,offer_version,release_id,seller_id,percent,state,data,request_key,request_hash,consented_at,created_at,updated_at) VALUES (UUID(),UUID(),UUID(),1,UUID(),UUID(),10,'approved','{}',UUID(),'h',UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))",
		"discounted contract":      "INSERT INTO order_contracts(id,order_id,user_id,game_id,payment_state,data,created_at) VALUES (UUID(),UUID(),UUID(),UUID(),'unissued','{\"price_adjustment\":{\"percent_off\":10}}',UTC_TIMESTAMP(6))",
	} {
		t.Run(name, func(t *testing.T) {
			subtest := t.Context()
			executeSQL(t, db, seed)
			if err := r.Down(subtest, 1); err == nil || !strings.Contains(err.Error(), "discounted contracts and approved seller discounts are forward-only") {
				t.Fatal("rollback must refuse discounted evidence:", err)
			}
			if err := r.Verify(subtest); err != nil {
				t.Fatal("a refused rollback must not leave an interrupted journal:", err)
			}
			executeSQL(t, db, "DELETE FROM seller_discounts")
			executeSQL(t, db, "DELETE FROM order_contracts")
		})
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated discounts must pass actual API/worker startup readiness:", err)
	}
	executeSQL(t, db, "DROP INDEX seller_discount_live ON seller_discounts")
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("readiness must reject a missing one-live-discount key")
	}
	executeSQL(t, db, "CREATE UNIQUE INDEX seller_discount_live ON seller_discounts (live_listing_id)")
	executeSQL(t, db, "ALTER TABLE account_listings MODIFY COLUMN browse_amount_minor BIGINT NOT NULL DEFAULT 0")
	if err := database.Ready(ctx, db); err == nil || !strings.Contains(err.Error(), "nullability") {
		t.Fatal("readiness must reject a browse key that cannot be absent:", err)
	}
}

func TestDiscountRuleAuthorityPreviewAndVersioning(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	m := discountStore(f)
	pack := catalog.PackageTarget(f.game.ID, "pack")
	d := discountRule(f, "Weekend", 10, discounts.ScopeItems, func(d *discounts.Definition) { d.Items = []discounts.Target{pack} })
	for _, p := range []*identity.Principal{f.buyer, nil} {
		if _, err := m.Create(ctx, p, discountmanager.CreateInput{RequestKey: uuid.NewString(), Definition: d}); err == nil {
			t.Fatal("only administrators manage discounts")
		}
	}
	high := d
	high.Percent = 60
	var invalid *discounts.Invalid
	if _, err := m.Create(ctx, f.admin, discountmanager.CreateInput{RequestKey: uuid.NewString(), Definition: high}); !errors.As(err, &invalid) || invalid.Issues[0].Path != "percent" {
		t.Fatal("administrators are limited to 50%:", err)
	}
	unknown := d
	unknown.Items = []discounts.Target{catalog.PackageTarget(f.game.ID, "missing")}
	if _, err := m.Create(ctx, f.admin, discountmanager.CreateInput{RequestKey: uuid.NewString(), Definition: unknown}); !errors.As(err, &invalid) {
		t.Fatal("unknown items are refused:", err)
	}
	key := uuid.NewString()
	draft, err := m.Create(ctx, f.admin, discountmanager.CreateInput{RequestKey: key, Definition: d})
	if err != nil || draft.Status != discounts.StatusDraft || draft.Version != 1 {
		t.Fatal(err)
	}
	if again, retryErr := m.Create(ctx, f.admin, discountmanager.CreateInput{RequestKey: key, Definition: d}); retryErr != nil || again.ID != draft.ID {
		t.Fatal("a retried create returns the same rule", retryErr)
	}
	if _, err = m.Create(ctx, f.admin, discountmanager.CreateInput{RequestKey: key, Definition: high}); !errors.Is(err, discounts.ErrConflict) && !errors.As(err, &invalid) {
		t.Fatal("a reused key with other content must conflict:", err)
	}
	// Activation needs the server preview of exactly this rule version.
	if _, err = m.Act(ctx, f.admin, draft.ID, "activate", discountmanager.ActionInput{Version: 1}); !errors.Is(err, discounts.ErrConflict) {
		t.Fatal("activation without a preview must conflict:", err)
	}
	preview, err := m.Preview(ctx, f.admin, discountmanager.PreviewInput{Definition: d, DiscountID: draft.ID, Version: 1})
	if err != nil || preview.Counts.Boost != 1 || preview.Counts.ByOutcome[discountmanager.OutcomeDiscounted] != 1 || preview.Items[0].WithMinor != "1110" {
		t.Fatalf("preview %+v %v", preview, err)
	}
	f.auth.clock.Add(int64(identity.RecentTTL/time.Second) + 1)
	if _, err = m.Act(ctx, f.admin, draft.ID, "activate", discountmanager.ActionInput{Version: 1, PreviewHash: preview.PreviewHash}); !errors.Is(err, identity.ErrRecent) {
		t.Fatal("price changes need recent verification:", err)
	}
	f.auth.clock.Add(-int64(identity.RecentTTL/time.Second) - 1)
	live, err := m.Act(ctx, f.admin, draft.ID, "activate", discountmanager.ActionInput{Version: 1, PreviewHash: preview.PreviewHash})
	if err != nil || live.Status != discounts.StatusActive || live.Phase != discounts.PhaseLive || live.Version != 2 {
		t.Fatal(err)
	}
	set, err := discounts.Load(ctx, f.auth.client, f.now())
	if err != nil {
		t.Fatal(err)
	}
	release, err := f.catalog.Published(ctx, f.game.Slug)
	if err != nil {
		t.Fatal(err)
	}
	public := catalog.PublicView(set, release)
	if price := public.Prices["pack/basic"]; price.AmountMinor != "1110" || price.OriginalMinor != "1234" || price.Discount == nil || price.Discount.PercentOff != 10 || price.Discount.EndsAt != nil {
		t.Fatalf("public price %+v", price)
	}
	raw, err := json.Marshal(public)
	if err != nil || strings.Contains(string(raw), "Weekend") {
		t.Fatal("rule names are staff-only", err)
	}
	// Editing a live rule needs the preview of exactly the new definition.
	edited := d
	edited.Percent = 20
	if _, err = m.Save(ctx, f.admin, live.ID, discountmanager.SaveInput{Version: live.Version, Definition: edited}); !errors.Is(err, discounts.ErrConflict) {
		t.Fatal("a live edit without its preview must conflict:", err)
	}
	stalePreview, err := m.Preview(ctx, f.admin, discountmanager.PreviewInput{Definition: d, DiscountID: live.ID, Version: live.Version})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = m.Save(ctx, f.admin, live.ID, discountmanager.SaveInput{Version: live.Version, Definition: edited, PreviewHash: stalePreview.PreviewHash}); !errors.Is(err, discounts.ErrConflict) {
		t.Fatal("the preview of another definition must not authorize this one:", err)
	}
	editPreview, err := m.Preview(ctx, f.admin, discountmanager.PreviewInput{Definition: edited, DiscountID: live.ID, Version: live.Version})
	if err != nil {
		t.Fatal(err)
	}
	saved, err := m.Save(ctx, f.admin, live.ID, discountmanager.SaveInput{Version: live.Version, Definition: edited, PreviewHash: editPreview.PreviewHash})
	if err != nil || saved.Version != 3 || saved.Definition.Percent != 20 {
		t.Fatal(err)
	}
	if _, err = m.Save(ctx, f.admin, live.ID, discountmanager.SaveInput{Version: live.Version, Definition: edited, PreviewHash: editPreview.PreviewHash}); !errors.Is(err, discounts.ErrConflict) {
		t.Fatal("a stale version must conflict:", err)
	}
	paused, err := m.Act(ctx, f.admin, live.ID, "pause", discountmanager.ActionInput{Version: saved.Version})
	if err != nil || paused.Status != discounts.StatusPaused {
		t.Fatal(err)
	}
	if set, err = discounts.Load(ctx, f.auth.client, f.now()); err != nil || len(set.Rules) != 0 {
		t.Fatal("a paused rule changes no price", err)
	}
	if _, err = m.Act(ctx, f.admin, live.ID, "archive", discountmanager.ActionInput{Version: paused.Version}); err != nil {
		t.Fatal(err)
	}
	revisions, err := f.auth.client.DiscountRevision.Query().Where(discountrevision.DiscountIDEQ(live.ID)).Count(ctx)
	if err != nil || revisions != 5 {
		t.Fatal("every change writes a revision", revisions, err)
	}
	audits, err := f.auth.client.AuthAudit.Query().Where(authaudit.TargetIDEQ(live.ID), authaudit.ActionHasPrefix("discount.")).Count(ctx)
	if err != nil || audits != 5 {
		t.Fatal("every change is audited", audits, err)
	}
	history, err := m.History(ctx, f.admin, live.ID, 0)
	if err != nil || len(history) != 5 || history[0].Action != "archived" || history[4].Action != "created" {
		t.Fatal("history", history, err)
	}
	// The owner may go above 50%.
	if _, err = f.auth.client.User.UpdateOneID(f.admin.User.ID).SetRole(identity.RoleOwner).Save(ctx); err != nil {
		t.Fatal(err)
	}
	owner := f.auth.principalFromSession(t, f.admin)
	if v := startDiscount(t, f, owner, high); v.Definition.Percent != 60 {
		t.Fatal("owner limit")
	}
}

func TestDiscountPackageContractCouponBestOfAndCheckout(t *testing.T) {
	f := paymentDB(t)
	base := f.base
	ctx := t.Context()
	rule := startDiscount(t, base, base.admin, discountRule(base, "Package sale", 10, discounts.ScopeCategory, func(d *discounts.Definition) { d.Category = discounts.CategoryBoost }))
	input := base.input("package")
	input.ExpectedAmount = "1110"
	if _, err := base.store.Create(ctx, base.buyer, input); !errors.Is(err, orders.ErrConflict) {
		t.Fatal("the reviewed discount token must be echoed:", err)
	}
	input = base.input("package")
	if _, err := base.store.Create(ctx, base.buyer, input); !errors.Is(err, orders.ErrConflict) {
		t.Fatal("the undiscounted amount is stale while a discount runs:", err)
	}
	input.ExpectedAmount, input.ExpectedDiscount = "1110", discountToken(rule)
	detail, err := base.store.Create(ctx, base.buyer, input)
	if err != nil {
		t.Fatal(err)
	}
	c := detail.Customer().Contract.Data
	if c.SubtotalMinor != "1234" || c.AmountMinor != "1110" || c.Discount != nil || c.PriceAdjustment == nil || c.PriceAdjustment.PercentOff != 10 || c.PriceAdjustment.AmountOffMinor != "124" {
		t.Fatalf("contract %+v", c)
	}
	if c.PriceAdjustment.Source != "" || c.PriceAdjustment.DiscountID != "" || c.Lines[len(c.Lines)-1].Label != "Discount (10%)" || c.Lines[len(c.Lines)-1].AmountMinor != "-124" {
		t.Fatalf("customer contract must carry the discount line without staff attribution: %+v", c)
	}
	staff, err := base.store.Get(ctx, base.admin, detail.Order.ID, true)
	if err != nil || staff.Contract.Data.PriceAdjustment.Source != "staff" || staff.Contract.Data.PriceAdjustment.DiscountID != rule.ID {
		t.Fatal("staff see the attribution", err)
	}
	// Ending the rule never changes an accepted contract; the invoice charges it.
	m := discountStore(base)
	if _, err = m.Act(ctx, base.admin, rule.ID, "end", discountmanager.ActionInput{Version: rule.Version}); err != nil {
		t.Fatal(err)
	}
	attempt, err := f.store.SeedLegacyCheckout(ctx, base.buyer, detail.Order.ID, payments.StartInput{ContractID: detail.Contract.ID, PolicyID: f.policy.ID, AcceptPolicy: true})
	if err != nil || attempt.AmountMinor != "1110" {
		t.Fatal("the hosted invoice must charge the discounted contract total", attempt.AmountMinor, err)
	}
	full := base.input("package")
	full.ExpectedAmount = "1234"
	fullDetail, err := base.store.Create(ctx, base.buyer, full)
	if err != nil {
		t.Fatal("after the rule ends new orders pay the list price:", err)
	}
	// The package has two capacity slots; release unpaid orders between checks.
	release := func(d orders.Detail) {
		if _, cancelErr := base.store.Transition(ctx, base.buyer, d.Order.ID, "cancel", false, orders.Action{Version: d.Order.Version}); cancelErr != nil {
			t.Fatal(cancelErr)
		}
	}
	release(fullDetail)

	// Coupons never stack: the lower total wins and an unused code is not claimed.
	coupon := func(code, value string) catalog.CouponView {
		v, saveErr := base.catalog.SaveCoupon(ctx, base.admin, "", 0, catalog.CouponDefinition{Code: code, Name: code, Enabled: true, Kind: "percentage", Value: value, Currency: "USD", StartsAt: base.now().Add(-time.Hour), EndsAt: base.now().Add(time.Hour), MinimumSubtotal: "0", Games: []string{}, Services: []string{}, Packages: []string{}, Categories: []string{"boosting"}})
		if saveErr != nil {
			t.Fatal(saveErr)
		}
		return v
	}
	strong, weak := coupon("STRONG20", "20"), coupon("WEAK5", "5")
	second := startDiscount(t, base, base.admin, discountRule(base, "Second sale", 10, discounts.ScopeAll, nil))
	check, err := base.catalog.CheckCoupon(ctx, base.buyer, base.game.Slug, catalog.CouponCheck{ReleaseID: base.game.CurrentRelease, Service: "boost", Package: "pack", Variant: "basic", Answers: input.Answers, Code: "WEAK5"})
	if err != nil || check.CouponOutcome != "discount_better" || check.AmountMinor != "1110" || check.Discount != nil || check.Sale == nil {
		t.Fatalf("weaker code %+v %v", check, err)
	}
	weakOrder := base.input("package")
	weakOrder.CouponCode, weakOrder.ExpectedAmount, weakOrder.ExpectedDiscount = "WEAK5", "1110", discountToken(second)
	weakDetail, err := base.store.Create(ctx, base.buyer, weakOrder)
	if err != nil || weakDetail.Contract.Data.Discount != nil || weakDetail.Contract.Data.PriceAdjustment == nil {
		t.Fatal("the better discount wins over a weaker code", err)
	}
	release(weakDetail)
	strongOrder := base.input("package")
	strongOrder.CouponCode, strongOrder.ExpectedAmount, strongOrder.ExpectedCouponVersion = "STRONG20", "987", strong.Version
	strongDetail, err := base.store.Create(ctx, base.buyer, strongOrder)
	if err != nil || strongDetail.Contract.Data.Discount == nil || strongDetail.Contract.Data.PriceAdjustment != nil {
		t.Fatal("a better coupon replaces the discount", err)
	}
	if n, countErr := base.auth.client.CouponClaim.Query().Where(couponclaim.CouponIDEQ(weak.ID)).Count(ctx); countErr != nil || n != 0 {
		t.Fatal("an unused code must not be claimed", n, countErr)
	}
	if n, countErr := base.auth.client.CouponClaim.Query().Where(couponclaim.CouponIDEQ(strong.ID)).Count(ctx); countErr != nil || n != 1 {
		t.Fatal("the winning code is claimed once", n, countErr)
	}
}

func TestDiscountCustomRequestLockAppliesToLaterQuote(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	m := discountStore(f)
	rule := startDiscount(t, f, f.admin, discountRule(f, "Custom sale", 15, discounts.ScopeItems, func(d *discounts.Definition) {
		d.Items = []discounts.Target{catalog.ServiceTarget(f.game.ID, "boost")}
	}))
	detail := f.create(t, "custom")
	other := f.create(t, "custom")
	lock := detail.Estimate.DiscountLock
	if lock == nil || lock.Percent != 15 || lock.DiscountID != rule.ID || !lock.Until.After(f.now().Add(29*24*time.Hour)) {
		t.Fatalf("a manually quoted request records the live discount: %+v", lock)
	}
	if _, err := m.Act(ctx, f.admin, rule.ID, "end", discountmanager.ActionInput{Version: rule.Version}); err != nil {
		t.Fatal(err)
	}
	quote := orders.QuoteInput{Version: detail.Order.Version, AmountMinor: "5000", Currency: "USD", Scope: "Synthetic custom scope", Reason: "Synthetic quote reason", DeliveryMinHours: 1, DeliveryMaxHours: 2, ExpiresAt: f.now().Add(24 * time.Hour)}
	quoted, err := f.store.IssueQuote(ctx, f.admin, detail.Order.ID, quote)
	if err != nil {
		t.Fatal(err)
	}
	q := quoted.Quote.Data
	if q.SubtotalMinor != "5000" || q.AmountMinor != "4250" || q.PriceAdjustment == nil || q.PriceAdjustment.PercentOff != 15 {
		t.Fatalf("the request's discount is kept after the rule ended: %+v", q)
	}
	accepted, err := f.store.Transition(ctx, f.buyer, detail.Order.ID, "accept", false, orders.Action{Version: quoted.Order.Version, QuoteID: quoted.Quote.ID, AcceptTerms: true, TermsVersion: q.TermsVersion})
	if err == nil {
		accepted, err = f.store.Get(ctx, f.buyer, detail.Order.ID, false)
	}
	if err != nil || accepted.Contract.Data.AmountMinor != "4250" || accepted.Contract.Data.PriceAdjustment.Source != "" {
		t.Fatal("the customer accepts the discounted quote without staff attribution", err)
	}
	// An expired lock no longer applies.
	executeSQL(t, f.auth.db, "UPDATE orders SET estimate=JSON_SET(estimate,'$.discount_lock.until',?) WHERE id=?", f.now().Add(-time.Second).Format(time.RFC3339Nano), other.Order.ID)
	quote.Version = other.Order.Version
	plain, err := f.store.IssueQuote(ctx, f.admin, other.Order.ID, quote)
	if err != nil || plain.Quote.Data.AmountMinor != "5000" || plain.Quote.Data.PriceAdjustment != nil {
		t.Fatal("an expired lock must not discount", err)
	}
}
