//go:build integration

package integration

import (
	"errors"
	"strings"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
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
