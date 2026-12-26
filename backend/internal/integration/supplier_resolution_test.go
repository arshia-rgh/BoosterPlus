//go:build integration

package integration

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/notification"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/orderevent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentallocation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopdelivery"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopreservation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierquote"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/conversations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

func TestSupplierResolutionPaymentReadFailureCannotBecomeNormalHold(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, _, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	view, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
	if err != nil || !view.Resolution.CanClaimManual {
		t.Fatal("fixture claim eligibility", err)
	}
	failure := errors.New("synthetic payment allocation read failure")
	f.base.auth.client.PaymentAllocation.Intercept(ent.InterceptFunc(func(ent.Querier) ent.Querier {
		return ent.QuerierFunc(func(context.Context, ent.Query) (ent.Value, error) { return nil, failure })
	}))
	if got, readErr := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0); !errors.Is(readErr, failure) || got.Resolution.Blocked != "" {
		t.Fatal("database error became ordinary held view", readErr)
	}
	input := supply.ResolutionInput{Version: view.Version, OrderVersion: view.Resolution.OrderVersion, RequestID: uuid.NewString(), Action: "claim_manual", Note: "Our team is arranging delivery for this order."}
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, input); !errors.Is(err, failure) {
		t.Fatal("mutation hid missing payment evidence", err)
	}
	if count, readErr := f.base.auth.client.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(id)).Count(ctx); readErr != nil || count != 0 || provider.calls.Load() != 0 {
		t.Fatal("failed payment read changed delivery", readErr)
	}
}

func TestSupplierResolutionTerminalFailureWaitsForStaff(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	provider.createErr = &suppliers.CreateFailure{Status: 400, Code: "REGION_RESTRICTED"}
	if err := worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err := f.base.auth.client.Order.Get(ctx, id)
	if err != nil || row.State != order.StateInProgress {
		t.Fatal("supplier refusal must keep the customer order processing", err)
	}
	event, err := f.base.auth.client.OrderEvent.Query().Where(orderevent.OrderIDEQ(id), orderevent.VersionEQ(row.Version)).Only(ctx)
	if err != nil || event.Message != supply.CustomerDelayMessage || strings.Contains(strings.ToLower(event.Message), "supplier") || strings.Contains(event.Message, "REGION") {
		t.Fatal("upstream refusal leaked as customer failure", err)
	}
	notified, err := f.base.auth.client.Notification.Query().Where(notification.MessageIDEQ(event.ID)).Exist(ctx)
	if err != nil || notified {
		t.Fatal("supplier delay was pushed as a customer notification", err)
	}
	// Isolated historical fixture: an older release's immutable review event
	// keeps its staff wording, but customers see only the pending-review text.
	if _, err = f.base.auth.client.ExecContext(ctx, "UPDATE order_events SET action='supplier_delivery_review', message=? WHERE id=?", "This product is not available for this account region.", event.ID); err != nil {
		t.Fatal(err)
	}
	customerEvents, err := f.base.store.Events(ctx, f.base.buyer, id, false, row.Version-1)
	if err != nil || len(customerEvents) != 1 || !strings.Contains(customerEvents[0].Message, "reviewing a delivery delay") {
		t.Fatal("historic automatic failure leaked", err)
	}
	staffEvents, err := f.base.store.Events(ctx, f.base.admin, id, true, row.Version-1)
	if err != nil || len(staffEvents) != 1 || staffEvents[0].Message != "This product is not available for this account region." {
		t.Fatal("staff historic evidence changed", err)
	}
	view, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
	if err != nil || !view.Resolution.CanClaimManual || !view.Resolution.CanFail || view.Resolution.UncertainOutcome || view.Attention.Classification != "supplier_rejected" || view.Attention.ErrorCode != "REGION_RESTRICTED" || view.Attention.CustomerStatus != "processing" {
		t.Fatal("staff resolution missing", err, view.Resolution, view.Attention)
	}
	private := "Internal: supplier refused REGION_RESTRICTED for this player."
	input := supply.ResolutionInput{Version: view.Version, OrderVersion: view.Resolution.OrderVersion, RequestID: uuid.NewString(), Action: "fail", Note: private}
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, input); !errors.Is(err, supply.ErrInvalid) {
		t.Fatal("failure without a customer reason accepted", err)
	}
	input.CustomerMessage = "This item can’t be delivered to your account’s region. Open Messages to choose a refund or another item."
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.buyer, id, input); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("customer resolved order", err)
	}
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, input); err != nil {
		t.Fatal(err)
	}
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, input); err != nil {
		t.Fatal("lost response must replay", err)
	}
	work, err := f.base.auth.client.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(id)).Only(ctx)
	if err != nil || work.State != "failed" || work.Note != private || work.CustomerMessage != input.CustomerMessage {
		t.Fatal("staff failure not recorded", err)
	}
	customerDetail, err := f.base.store.Get(ctx, f.base.buyer, id, false)
	if err != nil || customerDetail.Order.ShopResolution != "failed" {
		t.Fatal("customer history did not expose staff decision", err)
	}
	events, err := f.base.store.Events(ctx, f.base.buyer, id, false, 0)
	if err != nil {
		t.Fatal(err)
	}
	for _, item := range events {
		if strings.Contains(item.Message, "Internal") || strings.Contains(item.Message, "REGION_RESTRICTED") {
			t.Fatal("internal staff note reached the customer")
		}
	}
	if err = worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	if provider.calls.Load() != 1 {
		t.Fatal("resolved order purchased again")
	}
	if view, err = worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0); err != nil || view.Resolution.CanFail || view.Resolution.CanClaimManual || view.Resolution.CanComplete || view.Attention.Needed {
		t.Fatal("resolved order reopened", err)
	}
}

func TestSupplierResolutionManualClaimPermanentlyFencesConcurrentDispatch(t *testing.T) {
	checkout := nexusCheckoutFixture(t, false)
	f := checkout.payment
	f.base.auth.alerts.seeded = []string{"case"}
	ctx := t.Context()
	detail, err := checkout.shop.ReserveSupplier(ctx, f.base.buyer, f.base.game.Slug, checkout.product.ID, checkout.acceptance(checkout.quote(t)))
	if err != nil {
		t.Fatal("supplier checkout", err)
	}
	id := detail.OrderID
	worker, provider := checkout.worker, checkout.provider
	purchase, err := f.base.auth.client.SupplierPurchase.Query().Where(supplierpurchase.OrderIDEQ(id)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	payPurchase(t, f, id)
	view, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
	if err != nil || !view.Resolution.CanClaimManual {
		t.Fatal("unclaimed manual takeover missing", err)
	}
	if _, err = worker.ManualRecipient(ctx, f.base.auth.service, f.base.admin, id); err == nil {
		t.Fatal("unclaimed recipient disclosed")
	}
	input := supply.ResolutionInput{Version: view.Version, OrderVersion: view.Resolution.OrderVersion, RequestID: uuid.NewString(), Action: "claim_manual", Note: "Our team is arranging delivery for this order."}
	var group sync.WaitGroup
	for range 4 {
		group.Go(func() {
			if e := worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, input); e != nil {
				t.Error(e)
			}
		})
	}
	group.Wait()
	if err = worker.Dispatch(ctx, purchase.ID); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("manual takeover did not block pending dispatch", err)
	}
	if provider.calls.Load() != 0 {
		t.Fatal("manual takeover submitted supplier order")
	}
	private, err := worker.ManualRecipient(ctx, f.base.auth.service, f.base.admin, id)
	if err != nil || len(private.Fields) != 1 || private.Fields[0].Value != "synthetic-private-player" || private.Fields[0].Secret {
		t.Fatal("manual recipient reveal", err)
	}
	if _, err = worker.ManualRecipient(ctx, f.base.auth.service, f.base.buyer, id); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("customer reached staff recipient", err)
	}

	thread, err := supportStore(f.base).Create(ctx, f.base.buyer, false, conversations.CreateInput{Kind: "order", OrderID: id, RequestKey: uuid.NewString(), Subject: "Synthetic manual delivery support"})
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
	// Late uncertain or partial evidence must still prevent publishing a manual
	// completion proof. These isolated evidence rows never contact a provider.
	before, err := f.base.auth.client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil {
		t.Fatal(err)
	}
	for _, evidence := range []struct{ state, delivered string }{{"unresolved", ""}, {"partial", "0.5"}} {
		if _, err = f.base.auth.client.SupplierPurchase.UpdateOneID(purchase.ID).SetPostClaimed(true).SetState(evidence.state).SetDelivered(evidence.delivered).Save(ctx); err != nil {
			t.Fatal(err)
		}
		if err = authorize(); !errors.Is(err, shop.ErrConflict) {
			t.Fatal("unsafe supplier evidence permitted proof", evidence.state, err)
		}
	}
	if _, err = f.base.auth.client.SupplierPurchase.UpdateOneID(purchase.ID).SetPostClaimed(before.PostClaimed).SetState(before.State).SetDelivered(before.Delivered).Save(ctx); err != nil {
		t.Fatal(err)
	}
	allocation, err := f.base.auth.client.PaymentAllocation.Query().Where(paymentallocation.OrderIDEQ(id)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.base.auth.client.PaymentReceipt.UpdateOneID(allocation.ReceiptID).SetState("review").Save(ctx); err != nil {
		t.Fatal(err)
	}
	if err = authorize(); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("unconfirmed payment permitted proof", err)
	}
	if _, err = f.base.auth.client.PaymentReceipt.UpdateOneID(allocation.ReceiptID).SetState("confirmed").Save(ctx); err != nil {
		t.Fatal(err)
	}
	serviceCase, err := f.base.auth.client.ServiceCase.Create().SetOrderID(id).SetActiveOrderID(id).SetUserID(f.base.buyer.User.ID).SetRequestHash(strings.Repeat("c", 64)).SetKind("dispute").SetPolicy(map[string]any{}).SetPreviousState(string(order.StateInProgress)).SetCreatedAt(f.base.now()).SetUpdatedAt(f.base.now()).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if err = authorize(); !errors.Is(err, shop.ErrConflict) {
		t.Fatal("active case permitted proof", err)
	}
	if _, err = f.base.auth.client.ServiceCase.UpdateOne(serviceCase).ClearActiveOrderID().SetState("closed").Save(ctx); err != nil {
		t.Fatal(err)
	}
	accepted, err := f.base.auth.client.SupplierQuote.Query().Where(supplierquote.OrderIDEQ(id)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.base.auth.client.SupplierQuote.UpdateOne(accepted).ClearOrderID().Save(ctx); err != nil {
		t.Fatal(err)
	}
	if err = authorize(); err == nil {
		t.Fatal("supplier proof authorized without its consumed quote")
	}
	if _, err = f.base.auth.client.SupplierQuote.UpdateOne(accepted).SetOrderID(id).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if count, countErr := f.base.auth.client.ShopRecipient.Query().Count(ctx); countErr != nil || count != 0 {
		t.Fatal("supplier recipient must remain exclusively encrypted", countErr)
	}
	if count, countErr := f.base.auth.client.ShopReservation.Query().Where(shopreservation.OrderIDEQ(id)).Count(ctx); countErr != nil || count != 0 {
		t.Fatal("supplier checkout must not reserve manual stock", countErr)
	}
	if err = authorize(); err != nil {
		t.Fatal("valid supplier obligation could not authorize proof", err)
	}
	proof, _ := shopDeliveryProof(t, f, id)
	view, err = worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
	if err != nil || !view.Resolution.CanComplete {
		t.Fatal("manual completion unavailable", err)
	}
	completed := supply.ResolutionInput{Version: view.Version, OrderVersion: view.Resolution.OrderVersion, RequestID: uuid.NewString(), Action: "complete", Note: "Delivery completed and reviewed with the attached proof.", ProofMessageID: proof.ID, ConfirmDelivered: true}
	foreignStore, foreignID := shopDeliveryForFixture(t, f, true)
	deliveryChange(t, f, foreignStore, foreignID, "claim", "")
	foreignProof, _ := shopDeliveryProof(t, f, foreignID)
	forged := completed
	forged.RequestID, forged.ProofMessageID = uuid.NewString(), foreignProof.ID
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, forged); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("cross-order proof accepted", err)
	}
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, completed); err != nil {
		t.Fatal(err)
	}
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, completed); err != nil {
		t.Fatal("completion replay", err)
	}
	changed := completed
	changed.ProofMessageID = uuid.NewString()
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, changed); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("changed proof replay accepted", err)
	}
	row, err := f.base.auth.client.Order.Get(ctx, id)
	if err != nil || row.State != order.StateCompleted {
		t.Fatal("manual completion missing", err)
	}
	public, err := shopStore(f.base).Delivery(ctx, f.base.buyer, id, false)
	if err != nil || public.State != "completed" || public.ProofMessageID != "" || public.Note != "" || public.Supplier == nil || public.Supplier.Resolution != "" {
		t.Fatal("customer success exposed staff origin", public, err)
	}
	customerDetail, err := f.base.store.Get(ctx, f.base.buyer, id, false)
	if err != nil || customerDetail.Order.ShopResolution != "completed" {
		t.Fatal("manual success missing from customer order", err)
	}
	events, err := f.base.store.Events(ctx, f.base.buyer, id, false, 0)
	if err != nil {
		t.Fatal(err)
	}
	for _, event := range events {
		if event.Action == "approve_completion" && (event.ActorRole != "system" || event.Message != "Your delivery is complete.") {
			t.Fatal("completion timeline exposed staff origin", event)
		}
	}
	staff, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
	if err != nil || staff.Resolution.ProofMessageID != proof.ID || staff.Resolution.Note != completed.Note {
		t.Fatal("staff completion proof lost", err)
	}
	if err = worker.Dispatch(ctx, purchase.ID); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("completed order dispatch", err)
	}
	if provider.calls.Load() != 0 {
		t.Fatal("manual completion purchased automatically")
	}
	if _, err = worker.ManualRecipient(ctx, f.base.auth.service, f.base.admin, id); err == nil {
		t.Fatal("completed recipient disclosed")
	}

}

func TestSupplierResolutionConcurrentDispatchAndClaimHaveOneWinner(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	view, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
	if err != nil {
		t.Fatal(err)
	}
	input := supply.ResolutionInput{Version: view.Version, OrderVersion: view.Resolution.OrderVersion, RequestID: uuid.NewString(), Action: "claim_manual", Note: "Our team is arranging delivery for this order."}
	start := make(chan struct{})
	claim, dispatch := make(chan error, 1), make(chan error, 1)
	go func() { <-start; claim <- worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, input) }()
	go func() { <-start; dispatch <- worker.Dispatch(ctx, purchase.ID) }()
	close(start)
	claimErr, dispatchErr := <-claim, <-dispatch
	if claimErr != nil && !errors.Is(claimErr, supply.ErrConflict) || dispatchErr != nil && !errors.Is(dispatchErr, supply.ErrConflict) {
		t.Fatal("unexpected concurrent failure", claimErr, dispatchErr)
	}
	work, err := f.base.auth.client.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(id)).Exist(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if work && (claimErr != nil || provider.calls.Load() != 0) || !work && (claimErr == nil || provider.calls.Load() != 1) {
		t.Fatal("manual and automatic delivery both won")
	}
	if err = worker.Dispatch(ctx, purchase.ID); err != nil && !errors.Is(err, supply.ErrConflict) {
		t.Fatal(err)
	}
	if provider.calls.Load() > 1 {
		t.Fatal("duplicate automatic purchase")
	}
}

func TestSupplierResolutionConcurrentFailAndDispatchHaveOneWinner(t *testing.T) {
	checkout := nexusCheckoutFixture(t, false)
	f := checkout.payment
	ctx := t.Context()
	detail, err := checkout.shop.ReserveSupplier(ctx, f.base.buyer, f.base.game.Slug, checkout.product.ID, checkout.acceptance(checkout.quote(t)))
	if err != nil {
		t.Fatal("supplier checkout", err)
	}
	id := detail.OrderID
	worker, provider := checkout.worker, checkout.provider
	purchase, err := f.base.auth.client.SupplierPurchase.Query().Where(supplierpurchase.OrderIDEQ(id)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	payPurchase(t, f, id)
	view, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
	if err != nil || !view.Resolution.CanFail {
		t.Fatal("staff failure unavailable", err)
	}
	input := supply.ResolutionInput{Version: view.Version, OrderVersion: view.Resolution.OrderVersion, RequestID: uuid.NewString(), Action: "fail", Note: "Closing this delivery during review.", CustomerMessage: "We couldn’t deliver this item. Open Messages to review your options.", AcceptUncertain: true}
	start := make(chan struct{})
	fail, dispatch := make(chan error, 1), make(chan error, 1)
	go func() { <-start; fail <- worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, input) }()
	go func() { <-start; dispatch <- worker.Dispatch(ctx, purchase.ID) }()
	close(start)
	failErr, dispatchErr := <-fail, <-dispatch
	if failErr != nil && !errors.Is(failErr, supply.ErrConflict) || dispatchErr != nil && !errors.Is(dispatchErr, supply.ErrConflict) {
		t.Fatal("unexpected concurrent failure", failErr, dispatchErr)
	}
	resolved, err := f.base.auth.client.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(id)).Exist(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if resolved && provider.calls.Load() != 0 {
		t.Fatal("purchase sent after the staff decision committed")
	}
	for range 3 {
		if err = worker.Dispatch(ctx, purchase.ID); err != nil && !errors.Is(err, supply.ErrConflict) {
			t.Fatal(err)
		}
	}
	if provider.calls.Load() > 1 {
		t.Fatal("duplicate automatic purchase")
	}
}

func TestSupplierResolutionLateDeliveryDoesNotOverwriteStaffDecision(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	if err := worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	view, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
	if err != nil || !view.Resolution.CanFail || view.Resolution.CanClaimManual {
		t.Fatal("pending evidence controls", err)
	}
	input := supply.ResolutionInput{Version: view.Version, OrderVersion: view.Resolution.OrderVersion, RequestID: uuid.NewString(), Action: "fail", Note: "Staff closed this delivery while reviewing the customer's options.", CustomerMessage: "We couldn’t deliver this item. Open Messages to review your options."}
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, input); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("failing an in-flight purchase did not require acknowledging the uncertain outcome", err)
	}
	input.AcceptUncertain = true
	if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, input); err != nil {
		t.Fatal(err)
	}
	provider.result.Status = "completed"
	delivered := suppliers.Decimal("1")
	provider.result.Delivered = &delivered
	if err = worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err := f.base.auth.client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.ProviderStatus != "completed" || row.Delivered != "1" || row.Issue != "after_staff_resolution" || row.State != "held" {
		t.Fatal("late private evidence not retained for staff", err)
	}
	customer, err := f.base.auth.client.Order.Get(ctx, id)
	if err != nil || customer.State == order.StateCompleted {
		t.Fatal("late provider completion reopened or overwrote the staff decision", err)
	}
	staff, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
	if err != nil || staff.Attention.Classification != "after_staff_resolution" || !staff.Attention.Needed || staff.Issue != "after_staff_resolution" {
		t.Fatal("late evidence not visible to staff", err)
	}
	work, err := f.base.auth.client.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(id)).Only(ctx)
	if err != nil || work.State != "failed" || work.Note != input.Note {
		t.Fatal("late evidence changed staff resolution", err)
	}
	if provider.calls.Load() != 1 {
		t.Fatal("late delivery triggered duplicate purchase")
	}
}

func TestSupplierResolutionUnknownAndPartialCannotAuthorizeReplacement(t *testing.T) {
	for _, scenario := range []string{"unknown", "pending", "partial"} {
		t.Run(scenario, func(t *testing.T) {
			f := paymentDB(t)
			ctx := t.Context()
			worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
			payPurchase(t, f, id)
			if scenario == "unknown" {
				provider.createErr = suppliers.ErrAmbiguous
			}
			if scenario == "partial" {
				provider.result.Status = "partially_completed"
				amount := suppliers.Decimal("0.5")
				provider.result.Delivered = &amount
			}
			if err := worker.Dispatch(ctx, purchase.ID); err != nil {
				t.Fatal(err)
			}
			view, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
			if err != nil || view.Resolution.CanClaimManual || !view.Resolution.UncertainOutcome || !view.Attention.DuplicateRisk {
				t.Fatal("uncertain or partial takeover offered", err)
			}
			unsafe := supply.ResolutionInput{Version: view.Version, OrderVersion: view.Resolution.OrderVersion, RequestID: uuid.NewString(), Action: "claim_manual", Note: "Unsafe manual replacement must be rejected."}
			if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, unsafe); !errors.Is(err, supply.ErrConflict) {
				t.Fatal("unsafe replacement allowed", err)
			}
			unconfirmed := supply.ResolutionInput{Version: view.Version, OrderVersion: view.Resolution.OrderVersion, RequestID: uuid.NewString(), Action: "complete", Note: "Completion without explicit confirmation.", ProofMessageID: uuid.NewString()}
			if err = worker.Resolve(ctx, f.base.auth.service, f.base.admin, id, unconfirmed); !errors.Is(err, supply.ErrInvalid) {
				t.Fatal("completion without confirming actual delivery allowed", err)
			}
			if f.base.auth.client.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(id)).ExistX(ctx) {
				t.Fatal("rejected action recorded a resolution")
			}
			if provider.calls.Load() != 1 {
				t.Fatal("duplicate order created")
			}
		})
	}
}
