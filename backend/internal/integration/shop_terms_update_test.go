//go:build integration

package integration

import (
	"errors"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/authaudit"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproductevent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// The texts all live products carried on 24 December 2026.
const (
	liveOldRefundTerms = "If PLAYORA fails an agreed item, quantity, compatibility, access or guaranteed delivery condition, we refund 100% of the affected order purchase payment, even if part was delivered. PLAYORA covers the outgoing refund fee. By default the refund uses the original crypto asset and original units allocated to the order; a different basis needs your express agreement. We investigate wrong-recipient information on evidence. Verified damage caused by our delivery is assessed for separate fair monetary compensation. Contact the order's Help conversation or support@playoragames.com; an interface reporting limit does not erase accepted protections."
	liveOldFees        = "The confirmed shop price is the total payable to PLAYORA. Account-sale buyer/seller commissions do not apply. PLAYORA covers processing and outgoing protected-refund costs; separately charged wallet/exchange sending fees remain your responsibility. No undisclosed delivery, cancellation or administration fee is added after acceptance."
	termsOperator      = "terms1003-test"
	ownWording         = "Own refund wording that staff wrote for this product."
)

func termsIDs(items []shop.TermsListing) []string {
	out := make([]string, 0, len(items))
	for _, item := range items {
		out = append(out, item.ID)
	}
	return out
}

func policyOf(t *testing.T, data map[string]any) map[string]any {
	t.Helper()
	policy, ok := data["policy"].(map[string]any)
	if !ok {
		t.Fatal("product data has no policy")
	}
	return policy
}

// oldTerms puts the live old texts into a product's publication and draft.
// Publications are immutable through Ent; this is isolated fixture setup.
func oldTerms(t *testing.T, client *ent.Client, id string, change func(release, draft map[string]any)) *ent.ShopProduct {
	t.Helper()
	ctx := t.Context()
	row, err := client.ShopProduct.Get(ctx, id)
	if err != nil {
		t.Fatal(err)
	}
	release, err := client.ShopProductRelease.Get(ctx, row.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	for _, data := range []map[string]any{release.Data, row.Draft} {
		policy := policyOf(t, data)
		policy["refund_terms"], policy["fees"], policy["review_terms"] = liveOldRefundTerms, liveOldFees, ""
		// The shop never saves a null list; one fixture seeds its draft directly.
		if data["recipient"] == nil {
			data["recipient"] = []any{}
		}
	}
	if change != nil {
		change(release.Data, row.Draft)
	}
	if _, err = client.ExecContext(ctx, "UPDATE shop_product_releases SET data=? WHERE id=?", routingPrepareJSON(t, release.Data), release.ID); err != nil {
		t.Fatal(err)
	}
	row, err = client.ShopProduct.UpdateOne(row).SetDraft(row.Draft).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	return row
}

// withApprovedTerms is the only document a run may produce from before.
func withApprovedTerms(t *testing.T, before map[string]any) string {
	t.Helper()
	approved, policy := resale.ShopAgreementDefaults(), policyOf(t, before)
	for _, name := range []string{"refund_terms", "fees", "review_terms"} {
		policy[name] = approved[name]
	}
	return routingPrepareJSON(t, before)
}

// assertTermsOnly compares a changed product with its state before the run.
func assertTermsOnly(t *testing.T, client *ent.Client, before *ent.ShopProduct) *ent.ShopProduct {
	t.Helper()
	ctx := t.Context()
	after, err := client.ShopProduct.Get(ctx, before.ID)
	if err != nil {
		t.Fatal(err)
	}
	old, err := client.ShopProductRelease.Get(ctx, before.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	if policyOf(t, old.Data)["refund_terms"] != liveOldRefundTerms {
		t.Fatal("historic publication changed")
	}
	release, err := client.ShopProductRelease.Get(ctx, after.CurrentRelease)
	if err != nil || after.CurrentRelease == before.CurrentRelease || release.Version != before.Version+1 || after.Version != before.Version+1 || after.State != before.State || after.Title != before.Title {
		t.Fatal("product not republished once in the same state", before.Title, err)
	}
	if routingPrepareJSON(t, release.Data) != withApprovedTerms(t, old.Data) {
		t.Fatal("publication changed beyond the three terms", before.Title)
	}
	if routingPrepareJSON(t, after.Draft) != withApprovedTerms(t, before.Draft) {
		t.Fatal("draft changed beyond the three terms", before.Title)
	}
	var source, target any
	if legacy, e := client.SupplierBinding.Get(ctx, old.ID); e == nil {
		source = legacy.Data
		copied, readErr := client.SupplierBinding.Get(ctx, release.ID)
		if readErr != nil {
			t.Fatal("supplier source not carried over", readErr)
		}
		target = copied.Data
	} else {
		shared, readErr := client.SupplierRoutingBinding.Get(ctx, old.ID)
		copied, copyErr := client.SupplierRoutingBinding.Get(ctx, release.ID)
		if err = errors.Join(readErr, copyErr); err != nil {
			t.Fatal("supplier source not carried over", err)
		}
		source, target = shared.Data, copied.Data
	}
	if routingPrepareJSON(t, source) != routingPrepareJSON(t, target) {
		t.Fatal("supplier source or price evidence changed", before.Title)
	}
	events, err := client.ShopProductEvent.Query().Where(shopproductevent.ProductIDEQ(after.ID), shopproductevent.VersionEQ(after.Version)).Count(ctx)
	audits, auditErr := client.AuthAudit.Query().Where(authaudit.ActionEQ("shop_product_terms_updated"), authaudit.TargetIDEQ(after.ID), authaudit.ActorReferenceEQ("operator:"+termsOperator)).Count(ctx)
	if err = errors.Join(err, auditErr); err != nil || events != 1 || audits != 1 {
		t.Fatal("history or audit entry missing", events, audits, err)
	}
	return after
}

func messageCounts(t *testing.T, client *ent.Client) (jobs, notifications int) {
	t.Helper()
	rows, err := client.QueryContext(t.Context(), "SELECT (SELECT COUNT(*) FROM jobs),(SELECT COUNT(*) FROM notifications)")
	if err != nil {
		t.Fatal(err)
	}
	defer func() {
		if closeErr := rows.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	}()
	if !rows.Next() {
		t.Fatal("missing counts", rows.Err())
	}
	if err = errors.Join(rows.Scan(&jobs, &notifications), rows.Err()); err != nil {
		t.Fatal(err)
	}
	return jobs, notifications
}

func TestShopTermsUpdateTemplatesQuotesOrdersAndNewProducts(t *testing.T) {
	f := automaticProcess(t)
	ctx, base := t.Context(), f.payment.base
	client, slug := base.auth.client, base.game.Slug
	small := fazerMLBBProduct("mobile_legends_global", "78_8_diamonds", "78 + 8 Diamonds", "1", fazerGlobalNote)
	large := fazerMLBBProduct("mobile_legends_global", "156_16_diamonds", "156 + 16 Diamonds", "2", fazerGlobalNote)
	f.importFazer(t, small, large)
	if counts := f.run(t); counts["published"] != 2 {
		t.Fatal("fixture products not published", counts)
	}
	template := oldTerms(t, client, f.product.ID, nil)
	// One draft has unpublished staff edits; another product has own wording.
	edited := oldTerms(t, client, linkedListing(t, f, small.ID).ID, func(_, draft map[string]any) {
		draft["description"] = "Unpublished staff edit."
		policyOf(t, draft)["delivery_terms"] = "Unpublished delivery edit."
	})
	custom := oldTerms(t, client, linkedListing(t, f, large.ID).ID, func(release, draft map[string]any) {
		policyOf(t, release)["refund_terms"], policyOf(t, draft)["refund_terms"] = ownWording, ownWording
	})
	all := []string{template.ID, edited.ID, custom.ID}
	products := func() string {
		rows := []*ent.ShopProduct{}
		for _, id := range all {
			row, err := client.ShopProduct.Get(ctx, id)
			if err != nil {
				t.Fatal(err)
			}
			rows = append(rows, row)
		}
		return routingPrepareJSON(t, rows)
	}
	available := func(id string) bool {
		public, err := f.shop.Published(ctx, slug, id)
		if err != nil {
			t.Fatal(err)
		}
		return public.SupplierAvailable
	}

	// An unpaid order made on the old terms, before anything changes.
	reserved, err := f.shop.ReserveSupplier(ctx, base.buyer, slug, template.ID, func() shop.SupplierAcceptance {
		input := f.acceptance(f.quote(t))
		input.Recipient = map[string]string{"playerId": "123456789", "server": "1234"}
		return input
	}())
	if err != nil {
		t.Fatal("reserve on the old terms", err)
	}
	orderBefore, err := client.Order.Get(ctx, reserved.OrderID)
	if err != nil {
		t.Fatal(err)
	}
	contractBefore, err := client.OrderContract.Get(ctx, orderBefore.CurrentContract)
	if err != nil {
		t.Fatal(err)
	}

	start := products()
	jobs, notifications := messageCounts(t, client)
	report, err := f.shop.UpdateTerms(ctx, slug, termsOperator, false, nil)
	if err != nil || report.Executed || !slices.Equal(termsIDs(report.Templates), []string{template.ID}) || len(report.Change) != 3 || report.Change[0].ID != template.ID || !report.Change[0].Template || len(report.Changed)+len(report.Skipped) != 0 || len(report.Unsupported) != 1 || report.Unsupported[0].Title != "Synthetic fixture item" || !slices.Equal(termsIDs(report.Other), []string{custom.ID}) || !slices.Equal(report.Other[0].Other, []string{"refund_terms", "draft.refund_terms"}) || products() != start {
		t.Fatal("report changed products or is wrong", report, err)
	}
	for _, input := range []struct {
		slug, operator string
		ids            []string
	}{{slug, termsOperator, nil}, {slug, strings.Repeat("o", 72), all}, {slug, "", all}, {"", termsOperator, all}, {slug, termsOperator, []string{"bad"}}} {
		if _, err = f.shop.UpdateTerms(ctx, input.slug, input.operator, true, input.ids); !errors.Is(err, shop.ErrInvalid) {
			t.Fatal("unreviewed run accepted", input, err)
		}
	}
	// A run may not leave out a template that would keep spreading old text.
	if _, err = f.shop.UpdateTerms(ctx, slug, termsOperator, true, []string{edited.ID}); !errors.Is(err, shop.ErrInvalid) || !strings.Contains(err.Error(), template.ID) || products() != start {
		t.Fatal("run without the template accepted or not explained", err)
	}
	// The report already shows a product whose supplier source no longer fits.
	binding, err := client.SupplierRoutingBinding.Get(ctx, custom.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	broken := *binding.Data
	broken.Identity.GameID = uuid.NewString()
	if _, err = client.SupplierRoutingBinding.UpdateOneID(binding.ID).SetData(&broken).Save(ctx); err != nil {
		t.Fatal(err)
	}
	gone := uuid.NewString()
	report, err = f.shop.UpdateTerms(ctx, slug, termsOperator, false, append([]string{gone}, all...))
	if err != nil || !slices.Equal(termsIDs(report.Skipped), []string{custom.ID}) || report.Skipped[0].Reason != "publication_rules" || !slices.Equal(report.Unmatched, []string{gone}) {
		t.Fatal("report hides a product the run would refuse, or a missing id", report, err)
	}
	if _, err = client.SupplierRoutingBinding.UpdateOneID(binding.ID).SetData(binding.Data).Save(ctx); err != nil {
		t.Fatal(err)
	}
	// An open quote on the template stops the run before other products.
	f.quote(t)
	report, err = f.shop.UpdateTerms(ctx, slug, termsOperator, true, all)
	if err != nil || !report.Stopped || len(report.Changed) != 0 || !slices.Equal(termsIDs(report.Skipped), []string{template.ID}) || products() != start {
		t.Fatal("skipped template did not stop the run", report, err)
	}
	base.auth.clock.Add(180)
	// An open quote on another product skips only that product.
	quote, err := f.shop.QuoteRouting(ctx, base.buyer, slug, edited.ID, edited.CurrentRelease, "1")
	if err != nil {
		t.Fatal("quote", err)
	}
	if report, err = f.shop.UpdateTerms(ctx, slug, termsOperator, false, nil); err != nil || !slices.Equal(termsIDs(report.Skipped), []string{edited.ID}) {
		t.Fatal("report hides an open quote", report, err)
	}
	before := []bool{available(template.ID), available(edited.ID), available(custom.ID)}
	customBefore, err := client.ShopProductRelease.Get(ctx, custom.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	// Another product changes while the run works on the template. The clock is
	// first read inside the template's own transaction.
	var once sync.Once
	var changeErr error
	racing := shop.New(client, base.auth.service, func() time.Time {
		once.Do(func() { changeErr = client.ShopProduct.UpdateOneID(custom.ID).AddVersion(1).Exec(ctx) })
		return base.now()
	})
	report, err = racing.UpdateTerms(ctx, slug, termsOperator, true, all)
	skipped := termsIDs(report.Skipped)
	slices.Sort(skipped)
	waiting := []string{edited.ID, custom.ID}
	slices.Sort(waiting)
	if err = errors.Join(err, changeErr); err != nil || report.Stopped || !slices.Equal(termsIDs(report.Changed), []string{template.ID}) || !slices.Equal(skipped, waiting) {
		t.Fatal("first run", report, err)
	}
	assertTermsOnly(t, client, template)
	report, err = f.shop.UpdateTerms(ctx, slug, termsOperator, true, all)
	if err != nil || !slices.Equal(termsIDs(report.Changed), []string{custom.ID}) || !slices.Equal(termsIDs(report.Skipped), []string{edited.ID}) {
		t.Fatal("run after the change", report, err)
	}
	// Own wording stays; the known old texts beside it are replaced.
	customRow, err := client.ShopProduct.Get(ctx, custom.ID)
	if err != nil {
		t.Fatal(err)
	}
	customAfter, err := client.ShopProductRelease.Get(ctx, customRow.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	approved, expected := resale.ShopAgreementDefaults(), policyOf(t, customBefore.Data)
	expected["fees"], expected["review_terms"] = approved["fees"], approved["review_terms"]
	if routingPrepareJSON(t, customAfter.Data) != routingPrepareJSON(t, customBefore.Data) || policyOf(t, customRow.Draft)["refund_terms"] != ownWording {
		t.Fatal("own refund wording replaced or something else changed")
	}
	// The skipped product still sells on its open quote.
	if row, readErr := client.ShopProduct.Get(ctx, edited.ID); readErr != nil || row.CurrentRelease != quote.ReleaseID {
		t.Fatal("open checkout was interrupted", readErr)
	}
	base.auth.clock.Add(180)
	report, err = f.shop.UpdateTerms(ctx, slug, termsOperator, true, all)
	if err != nil || !slices.Equal(termsIDs(report.Changed), []string{edited.ID}) || len(report.Skipped) != 0 {
		t.Fatal("last run did not finish", report, err)
	}
	assertTermsOnly(t, client, edited)
	done := products()
	report, err = f.shop.UpdateTerms(ctx, slug, termsOperator, true, all)
	if err != nil || len(report.Change)+len(report.Changed)+len(report.Skipped) != 0 || products() != done {
		t.Fatal("finished products changed again", report, err)
	}
	if after := []bool{available(template.ID), available(edited.ID), available(custom.ID)}; !slices.Equal(before, after) || !after[0] {
		t.Fatal("availability changed", before, after)
	}
	if j, n := messageCounts(t, client); j != jobs || n != notifications {
		t.Fatal("run queued a job or a notification", j-jobs, n-notifications)
	}

	// The reserved order is paid and bought on the terms it accepted.
	payPurchase(t, f.payment, reserved.OrderID)
	orderAfter, err := client.Order.Get(ctx, reserved.OrderID)
	if err != nil || routingPrepareJSON(t, orderAfter.ShopSnapshot) != routingPrepareJSON(t, orderBefore.ShopSnapshot) || orderAfter.CurrentContract != orderBefore.CurrentContract {
		t.Fatal("accepted order changed", err)
	}
	contractAfter, err := client.OrderContract.Get(ctx, orderBefore.CurrentContract)
	if err != nil || routingPrepareJSON(t, contractAfter.Data) != routingPrepareJSON(t, contractBefore.Data) {
		t.Fatal("accepted terms changed", err)
	}
	// A new checkout works on the new publication.
	current, err := client.ShopProduct.Get(ctx, edited.ID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.shop.QuoteRouting(ctx, base.buyer, slug, edited.ID, current.CurrentRelease, "1"); err != nil {
		t.Fatal("new publication cannot be bought", err)
	}

	// Automation copies the corrected template into its next product.
	if _, err = client.ShopAutomationRule.UpdateOneID(base.game.ID).SetLeaseOwner(f.lease).SetLeaseUntil(base.now().Add(6 * time.Minute)).Save(ctx); err != nil {
		t.Fatal(err)
	}
	fresh := fazerMLBBProduct("mobile_legends_global", "234_23_diamonds", "234 + 23 Diamonds", "3", fazerGlobalNote)
	f.importFazer(t, small, large, fresh)
	if counts := f.run(t); counts["published"] != 1 {
		t.Fatal("new product not published", counts)
	}
	created, err := f.shop.Published(ctx, slug, linkedListing(t, f, fresh.ID).ID)
	if err != nil || created.Definition.Policy.RefundTerms != approved["refund_terms"] || created.Definition.Policy.Fees != approved["fees"] || created.Definition.Policy.ReviewTerms != approved["review_terms"] {
		t.Fatal("new product copied old terms", err)
	}
}

func TestShopTermsUpdateKeepsPriceCheckAndPurchaseHold(t *testing.T) {
	f := newRoutingPriceFixture(t)
	ctx, client, slug := t.Context(), f.base.auth.client, f.base.game.Slug
	id := f.purchase.ShopProductID
	update := func(before *ent.ShopProduct) *ent.ShopProduct {
		t.Helper()
		reviewBefore, err := client.SupplierPriceReview.Get(ctx, id)
		if err != nil || reviewBefore.ReleaseID != before.CurrentRelease {
			t.Fatal("fixture has no current price check", err)
		}
		report, err := f.store.UpdateTerms(ctx, slug, termsOperator, true, []string{id})
		if err != nil || !slices.Equal(termsIDs(report.Changed), []string{id}) {
			t.Fatal("terms not updated", report, err)
		}
		after, err := client.ShopProduct.Get(ctx, id)
		if err != nil {
			t.Fatal(err)
		}
		review, err := client.SupplierPriceReview.Get(ctx, id)
		if err != nil || review.ReleaseID != after.CurrentRelease || review.Version != reviewBefore.Version+1 {
			t.Fatal("price check did not move to the new publication", err)
		}
		// Everything else in the check record is the same.
		review.ReleaseID, review.Version, review.UpdatedAt = reviewBefore.ReleaseID, reviewBefore.Version, reviewBefore.UpdatedAt
		if routingPrepareJSON(t, review) != routingPrepareJSON(t, reviewBefore) {
			t.Fatal("price check record changed")
		}
		return after
	}
	available := func() bool {
		t.Helper()
		public, err := f.store.Published(ctx, slug, id)
		if err != nil {
			t.Fatal(err)
		}
		return public.SupplierAvailable
	}

	// The price evidence in the publication is too old by itself; only the
	// newer check of the same publication keeps the product on sale.
	f.priceRun(t)
	f.base.auth.clock.Add(1500)
	f.priceRun(t)
	f.base.auth.clock.Add(600)
	first := oldTerms(t, client, id, nil)
	_, binding := f.currentRouting(t)
	if binding.Data.Pricing == nil || f.base.now().Sub(binding.Data.Pricing.ObservedAt) <= 30*time.Minute || !available() {
		t.Fatal("fixture does not depend on the price check record")
	}
	second := update(first)
	assertTermsOnly(t, client, first)
	if !available() {
		t.Fatal("product became unavailable")
	}

	// A purchase hold survives on a paused product and on a published one.
	f.setRoutingCost("13")
	f.priceRun(t)
	for _, state := range []string{"paused", "published"} {
		if _, err := client.ShopProduct.UpdateOneID(id).SetState(state).Save(ctx); err != nil {
			t.Fatal(err)
		}
		held := oldTerms(t, client, id, nil)
		after := update(held)
		review, err := client.SupplierPriceReview.Get(ctx, id)
		if err != nil || after.State != state || review.Automation == nil || review.Automation.Hold != "needs_refresh" {
			t.Fatal("purchase hold lifted", state, err)
		}
		if state == "published" {
			if available() {
				t.Fatal("held product went on sale")
			}
			if _, err = f.store.QuoteRouting(ctx, f.base.buyer, slug, id, after.CurrentRelease, "1"); !errors.Is(err, shop.ErrConflict) {
				t.Fatal("held product accepted a checkout", err)
			}
		}
	}
	// The next good price check lifts the hold as usual.
	f.setRoutingCost(suppliers.Decimal("2"))
	f.priceRun(t)
	if !available() {
		t.Fatal("price checks no longer lift the hold")
	}
	if second.State != "published" || f.provider.calls.Load() != 0 || f.fazer.calls.Load() != 0 {
		t.Fatal("run purchased or changed the product state")
	}
}
