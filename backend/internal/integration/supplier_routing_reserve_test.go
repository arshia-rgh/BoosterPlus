//go:build integration

package integration

import (
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/orderevent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func routingAcceptance(f *routingQuoteFixture, q shop.SupplierQuoteView) shop.SupplierAcceptance {
	return shop.SupplierAcceptance{RequestKey: uuid.NewString(), QuoteID: q.ID, ExpectedAmount: q.AmountMinor, TermsVersion: f.base.auth.cfg.TermsVersion, AcceptTerms: true, Recipient: map[string]string{"player": "synthetic-private-player"}}
}

func TestSupplierRoutingReserveConsentReplayAndPrivateProjection(t *testing.T) {
	f := newRoutingQuoteFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	q := f.acceptedQuote(t, "1")
	input := routingAcceptance(f, q)
	for _, p := range []*identity.Principal{nil, f.base.admin, {User: f.base.buyer.User, Session: f.base.admin.Session}} {
		if _, err := f.store.ReserveRouting(ctx, p, f.base.game.Slug, f.purchase.ShopProductID, input); err == nil {
			t.Fatal("noncustomer reservation accepted")
		}
	}
	for _, mode := range []string{"consent", "terms", "amount", "recipient", "extra input"} {
		t.Run(mode, func(t *testing.T) {
			bad := routingAcceptance(f, q)
			switch mode {
			case "consent":
				bad.AcceptTerms = false
			case "terms":
				bad.TermsVersion = "stale"
			case "amount":
				bad.ExpectedAmount = "1"
			case "recipient":
				bad.Recipient["player"] = "!bad"
			case "extra input":
				bad.Recipient["password"] = "synthetic-secret"
			}
			if _, err := f.store.ReserveRouting(ctx, f.base.buyer, f.base.game.Slug, f.purchase.ShopProductID, bad); err == nil {
				t.Fatal("invalid acceptance saved")
			}
		})
	}
	if n, err := client.SupplierRoutingPlan.Query().Count(ctx); err != nil || n != 0 {
		t.Fatal("failed acceptance retained plan", n, err)
	}
	if n, err := client.SecretBundle.Query().Count(ctx); err != nil || n != 0 {
		t.Fatal("failed acceptance retained secret", n, err)
	}
	detail, err := f.store.ReserveRouting(ctx, f.base.buyer, f.base.game.Slug, f.purchase.ShopProductID, input)
	if err != nil || detail.Supplier == nil || detail.Supplier.State != "awaiting_payment" || detail.Purchase.AmountMinor != q.AmountMinor {
		t.Fatal("reservation failed", err)
	}
	raw := routingPrepareJSON(t, detail)
	for _, private := range []string{string(suppliers.NexusProduction), string(suppliers.FazerProduction), "maximum_cost", "merchant_id", "synthetic-private-player"} {
		if strings.Contains(raw, private) {
			t.Fatal("private evidence exposed", private)
		}
	}
	f.base.auth.clock.Add(121)
	again, err := f.store.ReserveRouting(ctx, f.base.buyer, f.base.game.Slug, f.purchase.ShopProductID, input)
	if err != nil || again.OrderID != detail.OrderID {
		t.Fatal("lost response replay failed after quote expiry", err)
	}
	changed := input
	changed.ExpectedAmount = "9999"
	if _, err = f.store.ReserveRouting(ctx, f.base.buyer, f.base.game.Slug, f.purchase.ShopProductID, changed); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("changed replay accepted", err)
	}
	plan, err := client.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDEQ(detail.OrderID)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = client.SupplierRoutingPlan.UpdateOne(plan).SetState("held").SetIssue("source_check_unavailable").Save(ctx); err != nil {
		t.Fatal(err)
	}
	view, err := f.store.Delivery(ctx, f.base.buyer, detail.OrderID, false)
	// Customers see a processing delivery, never an internal review state.
	if err != nil || view.Supplier == nil || view.Supplier.NeedsReview || !view.Supplier.Delayed || strings.Contains(routingPrepareJSON(t, view), "source_check_unavailable") {
		t.Fatal("customer hold projection leaks/missing", err)
	}
	if f.provider.calls.Load() != 0 || f.fazer.calls.Load() != 0 {
		t.Fatal("reservation made supplier purchase")
	}
}

func TestSupplierRoutingReservePendingLimitRollsBack(t *testing.T) {
	f := newRoutingQuoteFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	// The common fixture already contains one unpaid manual shop order.
	for range 2 {
		input := routingAcceptance(f, f.acceptedQuote(t, "1"))
		if _, err := f.store.ReserveRouting(ctx, f.base.buyer, f.base.game.Slug, f.purchase.ShopProductID, input); err != nil {
			t.Fatal(err)
		}
	}
	input := routingAcceptance(f, f.acceptedQuote(t, "1"))
	if _, err := f.store.ReserveRouting(ctx, f.base.buyer, f.base.game.Slug, f.purchase.ShopProductID, input); !errors.Is(err, identity.ErrLimited) {
		t.Fatal("pending cap lost", err)
	}
	if n, err := client.SupplierRoutingPlan.Query().Count(ctx); err != nil || n != 2 {
		t.Fatal("limit left extra plan", n, err)
	}
	if n, err := client.SecretBundle.Query().Count(ctx); err != nil || n != 2 {
		t.Fatal("limit left orphan secret", n, err)
	}
	quote, err := client.SupplierRoutingQuote.Get(ctx, input.QuoteID)
	if err != nil || quote.OrderID != nil {
		t.Fatal("limited quote consumed", err)
	}
	if n, err := client.SupplierPurchase.Query().Count(ctx); err != nil || n != 0 {
		t.Fatal("unpaid checkout selected supplier", n, err)
	}
}

// Card #444: a shared checkout accepted through the real writer must expire on
// the payment maintenance pass once its window ends, and not a minute before.
func TestSupplierRoutingReservedCheckoutExpiresAfterWindow(t *testing.T) {
	f := newRoutingQuoteFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	detail, err := f.store.ReserveRouting(ctx, f.base.buyer, f.base.game.Slug, f.purchase.ShopProductID, routingAcceptance(f, f.acceptedQuote(t, "1")))
	if err != nil {
		t.Fatal(err)
	}
	purchase, err := client.Order.Get(ctx, detail.OrderID)
	if err != nil {
		t.Fatal(err)
	}
	var deadline string
	if err = f.base.auth.db.QueryRowContext(ctx, "SELECT JSON_UNQUOTE(JSON_EXTRACT(data,'$.expires_at')) FROM order_contracts WHERE id=?", purchase.CurrentContract).Scan(&deadline); err != nil || !strings.HasSuffix(deadline, "Z") {
		t.Fatal("accepted deadline is not canonical UTC", deadline, err)
	}
	store := payments.New(client, f.base.auth.service, newPaymentProvider(t), "fixture:synthetic-merchant", true, f.base.now)
	maintain := func(minutes int) {
		t.Helper()
		f.base.auth.clock.Add(int64(minutes * 60))
		if e := store.Maintain(ctx); e != nil {
			t.Fatal(e)
		}
	}
	maintain(29) // the fixture policy reserves for 30 minutes
	plan, err := client.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDEQ(detail.OrderID)).Only(ctx)
	if err != nil || plan.State != "awaiting_payment" {
		t.Fatal("checkout expired inside its window", err)
	}
	if contract, e := client.OrderContract.Get(ctx, purchase.CurrentContract); e != nil || contract.PaymentState == ordercontract.PaymentStateRetired {
		t.Fatal("contract retired inside its window", e)
	}
	maintain(2)
	maintain(1)
	expired, err := client.SupplierRoutingPlan.Get(ctx, plan.ID)
	if err != nil || expired.State != "cancelled" || expired.Issue != "checkout_expired" || expired.SelectedPurchaseID != nil || expired.Version != plan.Version+1 || expired.InputSecretID != plan.InputSecretID {
		t.Fatal("unpaid shared checkout did not expire once with its evidence kept", err)
	}
	contract, err := client.OrderContract.Get(ctx, purchase.CurrentContract)
	if err != nil || contract.PaymentState != ordercontract.PaymentStateRetired || contract.ActiveOrderID != nil || contract.CapacityHeld {
		t.Fatal("expired shared contract still payable", err)
	}
	purchase, err = client.Order.Get(ctx, purchase.ID)
	if err != nil || purchase.State != order.StateExpired {
		t.Fatal("unpaid shared order did not expire", err)
	}
	count, err := client.OrderEvent.Query().Where(orderevent.OrderIDEQ(purchase.ID), orderevent.ActionEQ("supplier_routing_checkout_expired")).Count(ctx)
	if err != nil || count != 1 {
		t.Fatal("expiry event missing or duplicated", count, err)
	}
	var jobs int
	if err = f.base.auth.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM jobs WHERE kind='supplier.route'").Scan(&jobs); err != nil || jobs != 0 {
		t.Fatal("expiry scheduled a supplier route", jobs, err)
	}
	if n, err := client.SupplierPurchase.Query().Count(ctx); err != nil || n != 0 || f.provider.calls.Load() != 0 || f.fazer.calls.Load() != 0 {
		t.Fatal("expiry made a supplier purchase", n, err)
	}
}
