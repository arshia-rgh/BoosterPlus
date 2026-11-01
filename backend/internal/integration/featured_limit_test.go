//go:build integration

package integration

import (
	"database/sql"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
)

// featuredPurchase describes one synthetic purchase of a featured item.
type featuredPurchase struct {
	game, product, variant string
	kind                   order.Kind
	state                  order.State
	payment                ordercontract.PaymentState
	allocated              *time.Time
}

// insertFeaturedPurchase writes an order, its current agreement and, when
// paid, the verified payment allocation at the given instant.
func insertFeaturedPurchase(t *testing.T, client *ent.Client, buyer string, p featuredPurchase) string {
	t.Helper()
	ctx := t.Context()
	create := client.Order.Create().SetUserID(buyer).SetGameID(p.game).SetGameName("Synthetic").SetSlug("synthetic").SetKind(p.kind).
		SetVariantKey(p.variant).SetRequestKey(uuid.NewString()).SetRequestHash(strings.Repeat("a", 64)).SetState(p.state).
		SetAnswers(map[string]any{}).SetSnapshot(map[string]any{}).SetEstimate(map[string]any{}).SetTermsVersion("test-v1")
	contract := client.OrderContract.Create().SetUserID(buyer).SetGameID(p.game).SetPaymentState(p.payment).SetData(map[string]any{})
	if p.kind == order.KindShop {
		create.SetService("shop").SetShopProductID(p.product)
	} else {
		create.SetService("boost").SetPackageKey("pack")
		contract.SetPackageKey("pack").SetVariantKey(p.variant)
	}
	row, err := create.Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	agreement, err := contract.SetOrderID(row.ID).SetActiveOrderID(row.ID).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = client.Order.UpdateOneID(row.ID).SetCurrentContract(agreement.ID).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if p.allocated != nil {
		receipt, receiptErr := client.PaymentReceipt.Create().SetRecordID(uuid.NewString()).SetAttemptID(uuid.NewString()).SetOrderID(row.ID).SetUserID(buyer).
			SetCurrency("usdt").SetNetwork("tron").SetAmount("12.34").SetState("confirmed").SetObservationID(uuid.NewString()).SetCreatedAt(*p.allocated).SetUpdatedAt(*p.allocated).Save(ctx)
		if receiptErr != nil {
			t.Fatal(receiptErr)
		}
		if _, receiptErr = client.PaymentAllocation.Create().SetReceiptID(receipt.ID).SetContractID(agreement.ID).SetOrderID(row.ID).SetCurrency("USD").
			SetAmountMinor("1234").SetCryptoAmount("12.34").SetCreatedAt(*p.allocated).Save(ctx); receiptErr != nil {
			t.Fatal(receiptErr)
		}
	}
	return row.ID
}

// assertIndexedCount fails when the exact production count statement would
// scan a whole table or index.
func assertIndexedCount(t *testing.T, db *sql.DB, gameID string, p catalog.Promotion) {
	t.Helper()
	query, args, err := catalog.FeaturedPurchasesQuery(gameID, p)
	if err != nil {
		t.Fatal(err)
	}
	rows, err := db.QueryContext(t.Context(), "EXPLAIN "+query, args...)
	if err != nil {
		t.Fatal(err)
	}
	defer func() {
		if closeErr := rows.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	}()
	columns, err := rows.Columns()
	if err != nil {
		t.Fatal(err)
	}
	plan := []string{}
	for rows.Next() {
		values := make([]sql.RawBytes, len(columns))
		pointers := make([]any, len(columns))
		for i := range values {
			pointers[i] = &values[i]
		}
		if err = rows.Scan(pointers...); err != nil {
			t.Fatal(err)
		}
		line := make([]string, 0, len(values))
		for _, v := range values {
			line = append(line, string(v))
		}
		plan = append(plan, strings.Join(line, " | "))
	}
	if err = rows.Err(); err != nil {
		t.Fatal(err)
	}
	t.Logf("%s count plan:\n%s", p.Target, strings.Join(plan, "\n"))
	for _, line := range plan {
		if strings.Contains(line, "TableFullScan") || strings.Contains(line, "IndexFullScan") {
			t.Fatalf("%s purchase count scans a full table or index: %s", p.Target, line)
		}
	}
}

// TestFeaturedOfferPurchaseLimit counts only settled, live, paid purchases of
// the featured package inside the offer window. Discovery stays read-only.
func TestFeaturedOfferPurchaseLimit(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	client := f.auth.client
	now := time.Now().UTC().Truncate(time.Second)
	start, end := now.Add(-time.Hour), now.Add(time.Hour)
	at := func(v time.Time) *time.Time { return &v }
	paid := func(state order.State, payment ordercontract.PaymentState, variant string, allocated *time.Time) string {
		return insertFeaturedPurchase(t, client, f.buyer.User.ID, featuredPurchase{game: f.game.ID, variant: variant, kind: order.KindPackage, state: state, payment: payment, allocated: allocated})
	}
	// Counted: paid inside the window on live orders.
	paid(order.StateQueued, ordercontract.PaymentStateSettled, "basic", at(start))
	paid(order.StateCompleted, ordercontract.PaymentStateSettled, "basic", at(now))
	// Not counted: outside the window, unpaid, reversed, retired, cancelled,
	// another variant and another game with the same keys.
	paid(order.StateQueued, ordercontract.PaymentStateSettled, "basic", at(start.Add(-time.Second)))
	paid(order.StateQueued, ordercontract.PaymentStateSettled, "basic", at(end))
	paid(order.StateAwaitingPayment, ordercontract.PaymentStateAwaitingPayment, "basic", nil)
	paid(order.StateOnHold, ordercontract.PaymentStateFundsDetected, "basic", at(now))
	paid(order.StateExpired, ordercontract.PaymentStateRetired, "basic", at(now))
	paid(order.StateCancelled, ordercontract.PaymentStateSettled, "basic", at(now))
	paid(order.StateQueued, ordercontract.PaymentStateSettled, "other", at(now))
	insertFeaturedPurchase(t, client, f.buyer.User.ID, featuredPurchase{game: uuid.NewString(), variant: "basic", kind: order.KindPackage, state: order.StateQueued, payment: ordercontract.PaymentStateSettled, allocated: at(now)})

	limit := 3
	offer := catalog.Promotion{Key: "limited", Title: "Limited offer", Enabled: true, Target: "package", Package: "pack", Variant: "basic", StartsAt: start, EndsAt: end, CountLimit: &limit}
	c := f.game.Configuration
	c.Discovery = &catalog.Discovery{Capabilities: catalog.Capabilities(c, false), Promotions: []catalog.Promotion{offer}}
	saveDiscovery(t, f, c)
	read := func(count int) []catalog.PromotionView {
		t.Helper()
		view, err := f.catalog.DiscoveryProjection(ctx, f.game.Slug, now)
		if err != nil || len(view.Promotions) != count {
			t.Fatalf("offers count=%d: %v %+v", count, err, view.Promotions)
		}
		return view.Promotions
	}
	got := read(1)[0]
	if got.Remaining == nil || *got.Remaining != 1 || got.RemainingBasis != catalog.RemainingLimit {
		t.Fatalf("remaining %+v", got)
	}
	last := paid(order.StateInProgress, ordercontract.PaymentStateSettled, "basic", at(now))
	read(0) // The limit is reached; the card disappears.

	// Publishing an already exhausted limit is refused on the limit field.
	d, err := f.catalog.Mutate(ctx, f.admin, f.game.ID, "save", catalog.Change{Revision: f.game.Revision, Configuration: c})
	if err != nil {
		t.Fatal(err)
	}
	_, err = f.catalog.Mutate(ctx, f.admin, f.game.ID, "publish", catalog.Change{Revision: d.Revision})
	var invalid *catalog.Invalid
	if !errors.As(err, &invalid) || len(invalid.Issues) != 1 || invalid.Issues[0].Path != "discovery.promotions.0.count_limit" {
		t.Fatalf("exhausted limit published: %v", err)
	}
	f.game = d

	// A cancellation (refund) frees its slot.
	if _, err = client.Order.UpdateOneID(last).SetState(order.StateCancelled).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if got = read(1)[0]; got.Remaining == nil || *got.Remaining != 1 {
		t.Fatalf("freed slot %+v", got)
	}

	// Real capacity (two places, none held) below the limit wins when staff
	// also show stock.
	more := 50
	c.Discovery.Promotions[0].CountLimit, c.Discovery.Promotions[0].ShowQuantity = &more, true
	saveDiscovery(t, f, c)
	if got = read(1)[0]; got.Remaining == nil || got.RemainingBasis != catalog.RemainingInventory || *got.Remaining != 2 {
		t.Fatalf("inventory basis %+v", got)
	}
	assertIndexedCount(t, f.auth.db, f.game.ID, c.Discovery.Promotions[0])

	// A future start counts nothing and may be published at any level.
	one := 1
	c.Discovery.Promotions[0].CountLimit, c.Discovery.Promotions[0].ShowQuantity = &one, false
	c.Discovery.Promotions[0].StartsAt, c.Discovery.Promotions[0].EndsAt = now.Add(time.Hour), now.Add(2*time.Hour)
	saveDiscovery(t, f, c)

	// Discovery reads never write purchases or allocations.
	before, err := client.PaymentAllocation.Query().Count(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for range 3 {
		if _, err = f.catalog.DiscoveryProjection(ctx, f.game.Slug, now); err != nil {
			t.Fatal(err)
		}
	}
	if after, e := client.PaymentAllocation.Query().Count(ctx); e != nil || after != before {
		t.Fatal("discovery wrote allocations", before, after, e)
	}
}

func TestFeaturedCountOnlyOffer(t *testing.T) {
	f := orderDB(t)
	now := time.Now().UTC().Truncate(time.Second)
	start := now.Add(-time.Hour)
	limit := 2
	p := catalog.Promotion{Key: "limited", Title: "Limited package", Enabled: true, Target: "package", Package: "pack", Variant: "basic", StartsAt: start, CountLimit: &limit}
	c := f.game.Configuration
	c.Discovery = &catalog.Discovery{Capabilities: catalog.Capabilities(c, false), Promotions: []catalog.Promotion{p}}
	buy := func(at time.Time) {
		insertFeaturedPurchase(t, f.auth.client, f.buyer.User.ID, featuredPurchase{game: f.game.ID, variant: p.Variant, kind: order.KindPackage, state: order.StateQueued, payment: ordercontract.PaymentStateSettled, allocated: &at})
	}
	buy(start.Add(-time.Second))
	buy(start)
	saveDiscovery(t, f, c)
	assertIndexedCount(t, f.auth.db, f.game.ID, p)
	read := func(at time.Time) []catalog.PromotionView {
		t.Helper()
		view, err := f.catalog.DiscoveryProjection(t.Context(), f.game.Slug, at)
		if err != nil {
			t.Fatal(err)
		}
		return view.Promotions
	}
	if len(read(start.Add(-time.Second))) != 0 {
		t.Fatal("offer visible before start")
	}
	saleEnd := now.Add(time.Hour)
	startDiscount(t, f, f.admin, discountRule(f, "Featured package sale", 10, discounts.ScopeCategory, func(d *discounts.Definition) {
		d.Category, d.EndsAt, d.ShowEndDate = discounts.CategoryBoost, &saleEnd, true
	}))
	during := read(now)
	if len(during) != 1 || !during[0].EndsAt.IsZero() || during[0].Discount == nil || during[0].Discount.EndsAt == nil || !during[0].Discount.EndsAt.Equal(saleEnd) {
		t.Fatalf("sale expiry must belong to the price: %+v", during)
	}
	got := read(saleEnd)
	if len(got) != 1 || got[0].Discount != nil || got[0].AmountMinor != during[0].OriginalMinor {
		t.Fatalf("expired discount: %+v", got)
	}
	got = read(now.AddDate(1, 0, 0))
	if len(got) != 1 || !got[0].EndsAt.IsZero() || got[0].Remaining == nil || *got[0].Remaining != 1 {
		t.Fatalf("count-only offer: %+v", got)
	}
	buy(now)
	if got := read(now); len(got) != 0 {
		t.Fatalf("exhausted offer: %+v", got)
	}
}

// TestFeaturedShopOfferPurchaseLimit counts paid orders (not units) of the
// exact shop product variant and converts shown stock to whole purchases.
func TestFeaturedShopOfferPurchaseLimit(t *testing.T) {
	f, store, product, _ := shopPurchaseFixture(t)
	ctx := t.Context()
	client := f.base.auth.client
	definition := product.Definition
	definition.Variants[0].MinQuantity = 2
	definition.Variants[0].MaxQuantity = 3
	product, err := store.Save(ctx, f.base.admin, product.ID, product.Version, definition)
	if err != nil {
		t.Fatal(err)
	}
	if product, err = store.Change(ctx, f.base.admin, product.ID, product.Version, "publish"); err != nil {
		t.Fatal(err)
	}
	now := time.Now().UTC().Truncate(time.Second)
	at := func(v time.Time) *time.Time { return &v }
	buy := func(productID, variant string) {
		insertFeaturedPurchase(t, client, f.base.buyer.User.ID, featuredPurchase{game: f.base.game.ID, product: productID, variant: variant, kind: order.KindShop, state: order.StateQueued, payment: ordercontract.PaymentStateSettled, allocated: at(now)})
	}
	buy(product.ID, "fixture")
	buy(product.ID, "other")         // another variant
	buy(uuid.NewString(), "fixture") // another product
	limit := 2
	promotion := catalog.Promotion{Key: "shop_offer", Title: "Synthetic featured item", Enabled: true, Target: "shop", ProductID: product.ID, ReleaseID: product.CurrentRelease, Variant: "fixture", StartsAt: now.Add(-time.Hour), EndsAt: now.Add(time.Hour), CountLimit: &limit}
	config := f.base.game.Configuration
	config.Discovery.Promotions = []catalog.Promotion{promotion}
	saveDiscovery(t, f.base, config)
	read := func(count int) []catalog.PromotionView {
		t.Helper()
		out, e := f.base.catalog.DiscoveryProjection(ctx, f.base.game.Slug, now)
		if e != nil || len(out.Promotions) != count {
			t.Fatalf("offers count=%d: %v %+v", count, e, out.Promotions)
		}
		return out.Promotions
	}
	if got := read(1)[0]; got.Remaining == nil || *got.Remaining != 1 || got.RemainingBasis != catalog.RemainingLimit {
		t.Fatalf("shop limit %+v", got)
	}
	// Three units at a minimum of two are one possible purchase, below the
	// limit headroom, so stock is shown in purchases.
	more := 5
	config.Discovery.Promotions[0].CountLimit, config.Discovery.Promotions[0].ShowQuantity = &more, true
	saveDiscovery(t, f.base, config)
	if got := read(1)[0]; got.Remaining == nil || *got.Remaining != 1 || got.RemainingBasis != catalog.RemainingInventory {
		t.Fatalf("shop stock in purchases %+v", got)
	}
	assertIndexedCount(t, f.base.auth.db, f.base.game.ID, config.Discovery.Promotions[0])
	config.Discovery.Promotions[0].CountLimit, config.Discovery.Promotions[0].ShowQuantity = &limit, false
	config.Discovery.Promotions[0].EndsAt = time.Time{}
	saveDiscovery(t, f.base, config)
	assertIndexedCount(t, f.base.auth.db, f.base.game.ID, config.Discovery.Promotions[0])
	if got := read(1)[0]; !got.EndsAt.IsZero() || got.Remaining == nil || *got.Remaining != 1 {
		t.Fatalf("open shop offer: %+v", got)
	}
	buy(product.ID, "fixture")
	read(0)
}
