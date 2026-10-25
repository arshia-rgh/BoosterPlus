//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/migration"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func automationDraft(t *testing.T, owner bool) checkoutFixture {
	t.Helper()
	f := markupPublication(t, nexusCheckoutFixture(t, false))
	client := f.payment.base.auth.client
	ctx := t.Context()
	row, err := client.ShopProduct.Get(ctx, f.product.ID)
	if err != nil {
		t.Fatal(err)
	}
	data := row.Draft
	if owner {
		data["reviewed"] = false
	}
	row, err = client.ShopProduct.UpdateOne(row).SetState("draft").SetCurrentRelease("").SetDraft(data).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if owner {
		binding, e := client.SupplierBinding.Get(ctx, row.ID)
		if e != nil {
			t.Fatal(e)
		}
		a := &suppliers.AutomationState{Hold: "unreleased", Release: "unreleased", Availability: "unknown", ObservedUnreleased: true, Approval: "owner-autosupply194", ApprovedVersion: row.Version, ApprovedDraft: row.Draft, ApprovedBinding: binding.Data}
		if _, e = client.SupplierPriceReview.Create().SetID(row.ID).SetConnectionID("nexus-sandbox").SetStatus("unreleased").SetReleaseID("").SetRunID("owner:autosupply194").SetCheckedAt(time.Unix(f.payment.base.auth.clock.Load(), 0)).SetAutomation(a).Save(ctx); e != nil {
			t.Fatal(e)
		}
	}
	f.product, err = f.shop.Draft(ctx, f.payment.base.admin, row.ID)
	if err != nil {
		t.Fatal(err)
	}
	return f
}
func automationRun(t *testing.T, f checkoutFixture, window int64) *ent.SupplierPriceReview {
	t.Helper()
	if err := f.shop.PriceSyncHandler()(t.Context(), priceSyncJob(t, window, 0)); err != nil {
		t.Fatal(err)
	}
	return priceReview(t, f)
}
func setRelease(f checkoutFixture, released *bool, err error) {
	f.provider.quote.Product.IsReleased = released
	f.provider.quoteErr = err
}
func releaseFlag(value bool) *bool { return &value }

func TestSupplierAutomationPublishesOnlyExactApprovedDraftIgnoringMetadata(t *testing.T) {
	for _, metadata := range []struct {
		name  string
		value *bool
	}{{"false", releaseFlag(false)}, {"missing", nil}, {"true", releaseFlag(true)}} {
		t.Run(metadata.name, func(t *testing.T) {
			f := automationDraft(t, true)
			ctx := t.Context()
			base := f.payment.base
			client := base.auth.client
			before := releaseCount(t, f)
			supplierQuote(f, "2")
			f.provider.quote.Product.Offers[0].Cost = "2"
			setRelease(f, metadata.value, nil)
			done := automationRun(t, f, 1761120000)
			row, err := f.shop.Draft(ctx, base.admin, f.product.ID)
			if err != nil || row.State != "published" || row.CurrentRelease == "" || row.Definition.Variants[0].UnitAmountMinor != "230" || !row.Definition.Reviewed || done.Automation.Hold != "" || done.Automation.LastAction != "published_automatically" || releaseCount(t, f) != before+1 {
				t.Fatal("publication result", row.State, done, err)
			}
			public, err := f.shop.Published(ctx, base.game.Slug, row.ID)
			if err != nil || !public.SupplierAvailable {
				t.Fatal("published availability", err)
			}
			if err = f.shop.PriceSyncHandler()(ctx, priceSyncJob(t, 1761120000, 0)); err != nil || releaseCount(t, f) != before+1 {
				t.Fatal("duplicate publication", err)
			}
			if count, e := client.SupplierPurchase.Query().Count(ctx); e != nil || count != 0 || f.provider.calls.Load() != 0 {
				t.Fatal("automation placed order", count, e)
			}
		})
	}
}

func TestSupplierAutomationDoesNotApproveNewReviewedDraft(t *testing.T) {
	f := automationDraft(t, false)
	ctx := t.Context()
	base := f.payment.base
	before := releaseCount(t, f)
	setRelease(f, releaseFlag(false), nil)
	review := automationRun(t, f, 1761120000)
	row, err := f.shop.Draft(ctx, base.admin, f.product.ID)
	if err != nil || row.State != "draft" || releaseCount(t, f) != before || review.Automation.Approval != "" || review.Attention != "open" {
		t.Fatal("new draft auto-published", row, err)
	}
	// An explicit staff publication still works even with false in the historical binding.
	binding, err := base.auth.client.SupplierBinding.Get(ctx, row.ID)
	if err != nil {
		t.Fatal(err)
	}
	binding.Data.Product.IsReleased = releaseFlag(false)
	if _, err = base.auth.client.SupplierBinding.UpdateOne(binding).SetData(binding.Data).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = f.shop.Change(ctx, base.admin, row.ID, row.Version, "publish"); err != nil {
		t.Fatal("metadata blocked explicit publication", err)
	}
}

func TestSupplierAutomationLegacyHoldNeedsCurrentAvailability(t *testing.T) {
	f := automationDraft(t, true)
	ctx := t.Context()
	before := releaseCount(t, f)
	base := f.payment.base
	setRelease(f, releaseFlag(false), &suppliers.ReadFailure{Status: 503})
	failed := automationRun(t, f, 1761120000)
	if failed.Automation.Hold != "availability_pending" || releaseCount(t, f) != before {
		t.Fatal("failed read cleared legacy hold", failed)
	}
	listings, err := f.shop.List(ctx, base.admin, shop.Filters{})
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, item := range listings.Items {
		if item.ID == f.product.ID {
			found = true
			if item.SupplierHold != "recovering" {
				t.Fatal("old client cannot read pending hold", item.SupplierHold)
			}
		}
	}
	if !found {
		t.Fatal("pending draft missing from staff list")
	}
	f.provider.quoteErr = &suppliers.ReadFailure{Status: 404}
	unavailable := automationRun(t, f, 1761120900)
	if unavailable.Automation.Hold != "unavailable" || releaseCount(t, f) != before {
		t.Fatal("actual unavailable lost", unavailable)
	}
	f.provider.quoteErr = nil
	base.auth.clock.Add(120)
	first := automationRun(t, f, 1761121800)
	if first.Automation.Hold != "unavailable" || releaseCount(t, f) != before {
		t.Fatal("single read published", first)
	}
	base.auth.clock.Add(120)
	second := automationRun(t, f, 1761122700)
	row, err := f.shop.Draft(ctx, base.admin, f.product.ID)
	if err != nil || row.State != "published" || second.Automation.Hold != "" || releaseCount(t, f) != before+1 {
		t.Fatal("confirmed recovery did not publish", second, err)
	}
}

func TestSupplierAutomationDraftEditsAndCurrentRulesBlockPublication(t *testing.T) {
	for _, change := range []string{"saved edit", "requirements", "game paused", "fixed price", "unreviewed"} {
		t.Run(change, func(t *testing.T) {
			f := automationDraft(t, change != "unreviewed")
			ctx := t.Context()
			base := f.payment.base
			client := base.auth.client
			before := releaseCount(t, f)
			switch change {
			case "saved edit":
				value := f.product.Definition
				value.Title = "Edited after approval"
				if _, err := f.shop.Save(ctx, base.admin, f.product.ID, f.product.Version, value); err != nil {
					t.Fatal(err)
				}
			case "game paused":
				if _, err := client.Game.UpdateOneID(base.game.ID).SetPaused(true).Save(ctx); err != nil {
					t.Fatal(err)
				}
			case "fixed price":
				binding, err := client.SupplierBinding.Get(ctx, f.product.ID)
				if err != nil {
					t.Fatal(err)
				}
				binding.Data.OverrideMinor = "116"
				if _, err = client.SupplierBinding.UpdateOne(binding).SetData(binding.Data).Save(ctx); err != nil {
					t.Fatal(err)
				}
			case "unreviewed":
				value := f.product.Definition
				value.Reviewed = false
				if _, err := f.shop.Save(ctx, base.admin, f.product.ID, f.product.Version, value); err != nil {
					t.Fatal(err)
				}
			}
			setRelease(f, releaseFlag(false), nil)
			if change == "requirements" {
				f.provider.quoteErr = suppliers.ErrChanged
			}
			if err := f.shop.PriceSyncHandler()(ctx, priceSyncJob(t, 1761120000, 0)); err != nil {
				t.Fatal(err)
			}
			row, err := client.ShopProduct.Get(ctx, f.product.ID)
			if err != nil || row.State != "draft" || row.CurrentRelease != "" || releaseCount(t, f) != before {
				t.Fatal("unsafe draft published", row, err)
			}
			if change != "fixed price" {
				review := priceReview(t, f)
				if review.Attention != "open" {
					t.Fatal("publication blocker hidden", review)
				}
			}
		})
	}
}

func TestSupplierAutomationHoldRecoveryAndStaffPause(t *testing.T) {
	f := markupPublication(t, nexusCheckoutFixture(t, false))
	ctx := t.Context()
	base := f.payment.base
	client := base.auth.client
	f.provider.quoteErr = suppliers.ErrUnavailable
	held := automationRun(t, f, 1761120000)
	if held.Automation == nil || held.Automation.Hold != "unavailable" || held.Attention != "" || held.NextCheckAt == nil {
		t.Fatal("confirmed hold", held)
	}
	public, err := f.shop.Published(ctx, base.game.Slug, f.product.ID)
	if err != nil || public.SupplierAvailable {
		t.Fatal("detail bypassed hold", err)
	}
	page, err := f.shop.Browse(ctx, shop.BrowseInput{Slug: base.game.Slug})
	if err != nil {
		t.Fatal(err)
	}
	for _, item := range page.Items {
		if item.ID == f.product.ID && item.SupplierAvailable {
			t.Fatal("browse bypassed hold")
		}
	}
	available, err := f.shop.List(ctx, base.admin, shop.Filters{Availability: "available"})
	if err != nil {
		t.Fatal(err)
	}
	for _, item := range available.Items {
		if item.ID == f.product.ID {
			t.Fatal("available filter ignored hold")
		}
	}
	if _, err = f.shop.QuoteSupplier(ctx, base.buyer, base.game.Slug, f.product.ID, f.product.CurrentRelease, "1"); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("new quote bypassed hold", err)
	}
	if _, err = f.shop.AcknowledgePrice(ctx, base.admin, f.product.ID, held.Version); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("hold dismissed", err)
	}
	if _, err = f.shop.Change(ctx, base.admin, f.product.ID, f.product.Version, "pause"); err != nil {
		t.Fatal(err)
	}
	f.provider.quoteErr = nil
	base.auth.clock.Add(120)
	first := automationRun(t, f, 1761120900)
	if first.Automation.Hold != "unavailable" || first.Automation.Recoveries != 1 {
		t.Fatal("single read cleared hold", first)
	}
	base.auth.clock.Add(120)
	second := automationRun(t, f, 1761121800)
	if second.Automation.Hold != "" {
		t.Fatal("confirmed recovery stayed held", second)
	}
	row, err := client.ShopProduct.Get(ctx, f.product.ID)
	if err != nil || row.State != "paused" {
		t.Fatal("staff pause overwritten", row, err)
	}
	overview, err := f.shop.PriceSync(ctx, base.admin)
	if err != nil || len(overview.Repriced) == 0 {
		t.Fatal("automatic history absent", err)
	}
}

func TestSupplierAutomationNetworkFailureAndDurableRetry(t *testing.T) {
	f := markupPublication(t, nexusCheckoutFixture(t, false))
	ctx := t.Context()
	base := f.payment.base
	client := base.auth.client
	good := automationRun(t, f, 1761120000)
	f.provider.quoteErr = &suppliers.ReadFailure{Status: 503}
	base.auth.clock.Add(60)
	failure := automationRun(t, f, 1761120900)
	if failure.Automation.Hold != "" || failure.Automation.Availability != "unknown" || failure.NextCheckAt == nil || !failure.Automation.LastSuccess.Equal(*good.Automation.LastSuccess) {
		t.Fatal("network failure fabricated removal", failure)
	}
	public, err := f.shop.Published(ctx, base.game.Slug, f.product.ID)
	if err != nil || !public.SupplierAvailable {
		t.Fatal("network failure held sales", err)
	}
	base.auth.clock.Add(121)
	if err = f.shop.ScheduleSupplierPrices(ctx); err != nil {
		t.Fatal(err)
	}
	if err = f.shop.ScheduleSupplierPrices(ctx); err != nil {
		t.Fatal(err)
	}
	var count int
	if err = base.auth.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM jobs WHERE kind='supplier.price_sync' AND idempotency_key LIKE '%:retry'").Scan(&count); err != nil || count != 1 {
		t.Fatal("durable retry key", count, err)
	}
	raw, err := json.Marshal(map[string]any{"connection": "nexus-sandbox", "window": 1761121801, "batch": 0, "retry": true})
	if err != nil {
		t.Fatal(err)
	}
	job := priceSyncJob(t, 1761121801, 0)
	job.Payload = raw
	if err = f.shop.PriceSyncHandler()(ctx, job); err != nil {
		t.Fatal(err)
	}
	after := priceReview(t, f)
	if after.Version != failure.Version+1 || after.NextCheckAt == nil || after.NextCheckAt.Sub(time.Unix(base.auth.clock.Load(), 0)) != 5*time.Minute {
		t.Fatal("retry not bounded", after)
	}
	current, err := f.shop.Draft(ctx, base.admin, f.product.ID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.shop.Change(ctx, base.admin, current.ID, current.Version, "archive"); err != nil {
		t.Fatal(err)
	}
	base.auth.clock.Add(60)
	if err = f.shop.ScheduleSupplierPrices(ctx); err != nil {
		t.Fatal(err)
	}
	if err = base.auth.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM jobs WHERE kind='supplier.price_sync' AND idempotency_key LIKE '%:retry'").Scan(&count); err != nil || count != 1 {
		t.Fatal("archived offer kept generating retries", count, err)
	}
	if count, err = client.SupplierPurchase.Query().Count(ctx); err != nil || count != 0 {
		t.Fatal("retry spent funds", count, err)
	}
}

func TestSupplierAutomationSchemaReadinessAndForwardOnly(t *testing.T) {
	db := testDB(t)
	r := runner(t, db)
	ctx := t.Context()
	if err := r.Apply(ctx, 52); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("schema52 accepted by automation application")
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal(err)
	}
	if _, err := db.ExecContext(ctx, "ALTER TABLE supplier_price_reviews DROP INDEX supplier_price_review_due"); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("missing retry index accepted")
	}
	if _, err := db.ExecContext(ctx, "ALTER TABLE supplier_price_reviews ADD KEY supplier_price_review_due (connection_id,next_check_at,shop_product_id)"); err != nil {
		t.Fatal(err)
	}
	if err := r.Down(ctx, 1); err == nil {
		t.Fatal("durable purchase holds discarded")
	}
}

func TestSupplierAutomationMigrationSeedsExactSavedApprovals(t *testing.T) {
	f := automationDraft(t, false)
	ctx := t.Context()
	base := f.payment.base
	client := base.auth.client
	draft, err := client.ShopProduct.Get(ctx, f.product.ID)
	if err != nil {
		t.Fatal(err)
	}
	binding, err := client.SupplierBinding.Get(ctx, f.product.ID)
	if err != nil {
		t.Fatal(err)
	}
	seeds := []struct {
		id, product string
		version     int
	}{
		{"3a2ac7c5-40d9-461c-bcad-af0121e141dd", "mlbb:diamonds-global:257", 4},
		{"78ee023f-0203-41bc-9d6b-eaa117b9bf68", "mlbb:diamonds-global:3688", 4},
		{"941e4576-b737-4e2b-9b52-a00b59329ffa", "mlbb:diamonds-global:1412", 4},
		{"9b4c75e2-6f40-46cb-bba9-8dc71595a9da", "mlbb:diamonds-global:2975", 4},
		{"a2ed8c38-ce90-4530-9f58-88eafc80161b", "mlbb:diamonds-global:86", 5},
		{"a31c630f-84ad-435a-b64b-b2532dfb8295", "mlbb:diamonds-global:172", 4},
		{"cb7fbc09-7ed0-4b7e-b793-c164a84fa6df", "mlbb:diamonds-global:706", 4},
		{"dc55390a-a193-48d9-b3ea-7f3f046a5f50", "mlbb:diamonds-global:6000", 4},
	}
	for _, seed := range seeds {
		if _, err = client.ShopProduct.Create().SetID(seed.id).SetGameID(base.game.ID).SetGameName("Synthetic").SetSlug(seed.id).SetTitle("Synthetic approved draft").SetVersion(seed.version).SetDraft(draft.Draft).Save(ctx); err != nil {
			t.Fatal(err)
		}
		data := *binding.Data
		data.Connection = suppliers.NexusProduction
		data.Product.ID = seed.product
		if _, err = client.SupplierBinding.Create().SetID(seed.id).SetShopProductID(seed.id).SetData(&data).Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	raw, err := migration.Files.ReadFile("000053_supplier_automation.sql")
	if err != nil {
		t.Fatal(err)
	}
	start := strings.Index(string(raw), "INSERT INTO supplier_price_reviews")
	if start < 0 {
		t.Fatal("missing approval insert")
	}
	insert, _, ok := strings.Cut(string(raw)[start:], "-- +goose Down")
	if !ok {
		t.Fatal("missing boundary")
	}
	if _, err = base.auth.db.ExecContext(ctx, insert); err != nil {
		t.Fatal("migration approval insert", err)
	}
	for _, seed := range seeds {
		row, e := client.SupplierPriceReview.Get(ctx, seed.id)
		if e != nil {
			t.Fatal(e)
		}
		if row.Automation == nil || !row.Automation.ObservedUnreleased || row.Automation.ApprovedVersion != seed.version || row.Automation.Approval != "owner-autosupply194" || sameJSON(t, row.Automation.ApprovedDraft) != sameJSON(t, draft.Draft) || row.Automation.ApprovedBinding.Product.ID != seed.product {
			t.Fatal("incorrect prospective snapshot", row)
		}
		saved, e := client.ShopProduct.Get(ctx, seed.id)
		if e != nil || saved.State != "draft" || saved.CurrentRelease != "" || saved.Version != seed.version {
			t.Fatal("migration published/changed draft", e)
		}
	}
	if count, e := client.SupplierPriceReview.Query().Count(ctx); e != nil || count != 8 {
		t.Fatal("enrolled unapproved draft", count, e)
	}
	// A later revision and a fixed-price setting must both fail the seed guard.
	if _, err = client.SupplierPriceReview.Delete().Exec(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = client.ShopProduct.UpdateOneID(seeds[0].id).AddVersion(1).Save(ctx); err != nil {
		t.Fatal(err)
	}
	changed, e := client.SupplierBinding.Get(ctx, seeds[1].id)
	if e != nil {
		t.Fatal(e)
	}
	changed.Data.OverrideMinor = "1234"
	if _, err = client.SupplierBinding.UpdateOne(changed).SetData(changed.Data).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = base.auth.db.ExecContext(ctx, insert); err != nil {
		t.Fatal(err)
	}
	if count, e := client.SupplierPriceReview.Query().Count(ctx); e != nil || count != 6 {
		t.Fatal("seed ignored revised/fixed guards", count, e)
	}
}

func TestSupplierAutomationManualSyncRequiresStaffAndCoalesces(t *testing.T) {
	f := nexusCheckoutFixture(t, false)
	ctx := t.Context()
	base := f.payment.base
	if err := f.shop.StartPriceSync(ctx, base.buyer); err == nil {
		t.Fatal("customer queued staff automation")
	}
	for range 2 {
		if err := f.shop.StartPriceSync(ctx, base.admin); err != nil {
			t.Fatal(err)
		}
	}
	var count int
	if err := base.auth.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM jobs WHERE kind='supplier.price_sync'").Scan(&count); err != nil || count != 1 {
		t.Fatal("repeat request was not coalesced", count, err)
	}
	if f.provider.calls.Load() != 0 {
		t.Fatal("sync request bought an offer")
	}
}
