//go:build integration

package integration

import (
	"errors"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopreservation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/conversations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

func TestSupplierResolutionRealCheckoutRetryableRemainsDelayed(t *testing.T) {
	f := nexusCheckoutFixture(t, false)
	ctx, base := t.Context(), f.payment.base
	detail, err := f.shop.ReserveSupplier(ctx, base.buyer, base.game.Slug, f.product.ID, f.acceptance(f.quote(t)))
	if err != nil {
		t.Fatal(err)
	}
	payPurchase(t, f.payment, detail.OrderID)
	purchase, err := base.auth.client.SupplierPurchase.Query().Where(supplierpurchase.OrderIDEQ(detail.OrderID)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	f.provider.createErr = &suppliers.CreateFailure{Status: 400, Code: "NOT_ENOUGH_SHOP_BALANCE"}
	if err = f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	view, err := f.shop.Delivery(ctx, base.buyer, detail.OrderID, false)
	if err != nil || view.Supplier == nil || view.State != "pending" || view.Supplier.State != "pending" || !view.Supplier.Delayed || view.Supplier.FailureMessage != "" || view.Supplier.Resolution != "" {
		t.Fatal("supplier funding failure was not projected as a customer delay", err)
	}
	staff, err := f.worker.StaffPurchase(ctx, base.auth.service, base.admin, detail.OrderID, 0)
	if err != nil || staff.State != "failed" || staff.Attention.Classification != "insufficient_balance" || !staff.Attention.Needed || staff.Attention.DuplicateRisk || !staff.Resolution.CanClaimManual || f.provider.calls.Load() != 1 {
		t.Fatal("private funding evidence or single-purchase fence changed", err, staff.Attention)
	}
	customer, err := base.auth.client.Order.Get(ctx, detail.OrderID)
	if err != nil || customer.State != order.StateInProgress {
		t.Fatal("supplier funding failure did not keep the customer order processing", err)
	}
	if count, countErr := base.auth.client.ShopReservation.Query().Where(shopreservation.OrderIDEQ(detail.OrderID)).Count(ctx); countErr != nil || count != 0 {
		t.Fatal("supplier status invented a manual stock reservation", countErr)
	}
}

func TestSupplierResolutionHeldSharedPlanCompletesWithoutSelection(t *testing.T) {
	f := newRoutingQuoteFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	quote := f.acceptedQuote(t, "1")
	detail, err := f.store.ReserveRouting(ctx, f.base.buyer, f.base.game.Slug, f.purchase.ShopProductID, routingAcceptance(f, quote))
	if err != nil {
		t.Fatal(err)
	}
	// Fund this normal shared checkout using confirmed synthetic allocation in
	// the disposable database, with no manual stock or supplier purchase row.
	f.purchase, err = client.Order.Get(ctx, detail.OrderID)
	if err != nil {
		t.Fatal(err)
	}
	f.contract, err = client.OrderContract.Get(ctx, f.purchase.CurrentContract)
	if err != nil {
		t.Fatal(err)
	}
	fundRoutingPlan(t, f.routingPrepareFixture)
	plan, err := client.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDEQ(detail.OrderID)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	f.reader.quotes = map[string]suppliers.Quote{}
	if err = f.worker.RoutePaid(ctx, plan.ID); err != nil {
		t.Fatal(err)
	}
	view, err := f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, detail.OrderID, 0)
	if err != nil || !view.Resolution.CanClaimManual || !view.Resolution.CanFail {
		t.Fatal("unselected held plan cannot be claimed", err)
	}
	input := supply.ResolutionInput{Version: view.Version, OrderVersion: view.Resolution.OrderVersion, RequestID: uuid.NewString(), Action: "claim_manual", Note: "Our team is arranging this delivery manually."}
	if err = f.worker.Resolve(ctx, f.base.auth.service, f.base.admin, detail.OrderID, input); err != nil {
		t.Fatal(err)
	}
	thread, err := supportStore(f.base).Create(ctx, f.base.buyer, false, conversations.CreateInput{Kind: "order", OrderID: detail.OrderID, RequestKey: uuid.NewString(), Subject: "Synthetic shared delivery support"})
	if err != nil {
		t.Fatal(err)
	}
	authorize := func() error {
		return f.base.auth.service.AuthorizedTransaction(ctx, f.base.admin, "admin", true, func(tx *ent.Tx, current *identity.Principal) error {
			conversation, readErr := tx.Conversation.Get(ctx, thread.ID)
			if readErr != nil {
				return readErr
			}
			return shop.AuthorizeProofPublication(ctx, tx, current, conversation)
		})
	}
	if _, err = client.SupplierRoutingQuote.UpdateOneID(plan.QuoteID).ClearOrderID().Save(ctx); err != nil {
		t.Fatal(err)
	}
	if err = authorize(); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("shared proof ignored consumed quote binding", err)
	}
	if _, err = client.SupplierRoutingQuote.UpdateOneID(plan.QuoteID).SetOrderID(detail.OrderID).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if err = authorize(); err != nil {
		t.Fatal("valid held shared obligation could not publish proof", err)
	}
	proof, _ := shopDeliveryProof(t, &paymentFixture{base: f.base}, detail.OrderID)
	view, err = f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, detail.OrderID, 0)
	if err != nil || !view.Resolution.CanComplete {
		t.Fatal("claimed shared delivery not completable", err)
	}
	input = supply.ResolutionInput{Version: view.Version, OrderVersion: view.Resolution.OrderVersion, RequestID: uuid.NewString(), Action: "complete", Note: "Manual delivery was completed with the published evidence.", ProofMessageID: proof.ID, ConfirmDelivered: true}
	if err = f.worker.Resolve(ctx, f.base.auth.service, f.base.admin, detail.OrderID, input); err != nil {
		t.Fatal(err)
	}
	public, err := f.store.Delivery(ctx, f.base.buyer, detail.OrderID, false)
	if err != nil || public.Supplier == nil || public.Supplier.Resolution != "" || public.State != "completed" || public.Supplier.Delayed || public.ProofMessageID != "" || public.Note != "" || public.Supplier.Delivered != public.Supplier.Requested {
		t.Fatal("shared manual completion missing", err)
	}
	if err = f.worker.RoutePaid(ctx, plan.ID); err != nil {
		t.Fatal("terminal route replay", err)
	}
	if count, countErr := client.SupplierPurchase.Query().Count(ctx); countErr != nil || count != 0 || f.provider.calls.Load() != 0 || f.fazer.calls.Load() != 0 {
		t.Fatal("manual completion selected or purchased a supplier", countErr)
	}
	if count, countErr := client.ShopReservation.Query().Where(shopreservation.OrderIDEQ(detail.OrderID)).Count(ctx); countErr != nil || count != 0 {
		t.Fatal("shared manual delivery invented stock", countErr)
	}
}
