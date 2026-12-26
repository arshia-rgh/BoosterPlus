//go:build integration

package integration

import (
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/orderevent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

// Every supplier outcome other than verified complete delivery leaves the
// customer order processing, needs staff attention, and is never followed by
// another create request: not by queue redelivery, maintenance, the paid-order
// wake-up or a callback-triggered reconciliation.
func TestSupplierSingleSubmissionEveryFailureKeepsCustomerProcessing(t *testing.T) {
	for _, scenario := range []string{"funding", "region", "already_owned", "rejected_5xx", "unknown", "partial", "unconfirmed", "cancelled", "completed_short"} {
		t.Run(scenario, func(t *testing.T) {
			f := paymentDB(t)
			ctx := t.Context()
			worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
			payPurchase(t, f, id)
			switch scenario {
			case "funding":
				provider.createErr = &suppliers.CreateFailure{Status: 400, Code: "NOT_ENOUGH_SHOP_BALANCE"}
			case "region":
				provider.createErr = &suppliers.CreateFailure{Status: 400, Code: "REGION_RESTRICTED"}
			case "already_owned":
				provider.result.Status = "failed"
				provider.result.Reason = "PRODUCT_ALREADY_BOUGHT"
			case "rejected_5xx":
				provider.createErr = &suppliers.CreateFailure{Status: 503}
			case "unknown":
				provider.createErr = suppliers.ErrAmbiguous
			case "partial":
				a, b := suppliers.Decimal("1"), suppliers.Decimal("0.5")
				provider.result.Status = "partially_completed"
				provider.result.Requested, provider.result.Delivered = &a, &b
			case "unconfirmed":
				provider.result.Status = "failed"
				provider.result.Reason = "DELIVERY_UNCONFIRMED"
			case "cancelled":
				provider.result.Status = "cancelled"
			case "completed_short":
				zero := suppliers.Decimal("0")
				provider.result.Status = "completed"
				provider.result.Delivered = &zero
			}
			if err := worker.Dispatch(ctx, purchase.ID); err != nil {
				t.Fatal(err)
			}
			for range 3 {
				f.base.auth.clock.Add(300)
				tolerated(t, worker.Dispatch(ctx, purchase.ID))
				if err := worker.Maintain(ctx); err != nil {
					t.Fatal(err)
				}
				tolerated(t, worker.Reconcile(ctx, purchase.ID))
			}
			if provider.calls.Load() != 1 {
				t.Fatal("obligation sent more than one create request", provider.calls.Load())
			}
			row, err := f.base.auth.client.SupplierPurchase.Get(ctx, purchase.ID)
			if err != nil || row.CreateClaimedAt == nil || row.State == "completed" || row.State == "retryable" {
				t.Fatal("failure was completed or offered for retry", err)
			}
			if count, countErr := f.base.auth.client.SupplierAttempt.Query().Where(supplierattempt.PurchaseIDEQ(purchase.ID)).Count(ctx); countErr != nil || count != 1 {
				t.Fatal("failure created another attempt", count, countErr)
			}
			customer, err := f.base.auth.client.Order.Get(ctx, id)
			if err != nil || customer.State != order.StateInProgress && customer.State != order.StateQueued {
				t.Fatal("supplier outcome changed the customer order", err)
			}
			view, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
			if err != nil || !view.Attention.Needed || !view.Attention.CreateClaimed || view.Attention.CustomerStatus != "processing" || view.Attention.Explanation == "" {
				t.Fatal("staff exception missing", err, view.Attention)
			}
			// The owner may be told to deliver by hand only where nothing was bought.
			alert := f.base.auth.alerts.waiting(t, "delivery", 1)[0]
			title, first := "Needs you: delivery failed, USD 12.34", "Check with the supplier before you deliver by hand."
			switch scenario {
			case "funding", "region":
				first = "Synthetic shop game, fixture"
			case "completed_short", "cancelled":
				title = "Needs you: delivery unclear, USD 12.34"
			case "unknown", "rejected_5xx":
				title, first = "Needs you: delivery unclear, USD 12.34", "Do not deliver by hand yet. The supplier may still deliver."
			}
			if alert.Title != title || alert.Lines[0] != first {
				t.Fatalf("%+v, want %q, %q", alert, title, first)
			}
			if count, countErr := f.base.auth.client.PaymentAllocation.Query().Count(ctx); countErr != nil || count != 1 {
				t.Fatal("customer was charged again", count, countErr)
			}
		})
	}
}

func TestSupplierSingleSubmissionConcurrentDispatchSendsOnce(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	var wg sync.WaitGroup
	for range 8 {
		wg.Go(func() {
			if err := worker.Dispatch(ctx, purchase.ID); err != nil && !errors.Is(err, supply.ErrConflict) {
				t.Error(err)
			}
		})
	}
	wg.Wait()
	if provider.calls.Load() != 1 {
		t.Fatal("concurrent dispatch sent more than one create", provider.calls.Load())
	}
	for range 3 {
		if err := worker.WakePaid(ctx); err != nil {
			t.Fatal(err)
		}
		tolerated(t, worker.Dispatch(ctx, purchase.ID))
	}
	if provider.calls.Load() != 1 {
		t.Fatal("duplicate delivery or wake-up resent the create")
	}
}

// A crash after the durable claim but before a known response is uncertain:
// only read-only reconciliation follows, never a create.
func TestSupplierSingleSubmissionCrashAfterClaimNeverResends(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	now := time.Unix(f.base.auth.clock.Load(), 0)
	if _, err := f.base.auth.client.SupplierPurchase.UpdateOne(purchase).SetPostClaimed(true).SetCreateClaimedAt(now).SetState("sending").Save(ctx); err != nil {
		t.Fatal(err)
	}
	for range 3 {
		f.base.auth.clock.Add(300)
		tolerated(t, worker.Dispatch(ctx, purchase.ID))
		if err := worker.Maintain(ctx); err != nil {
			t.Fatal(err)
		}
	}
	if provider.calls.Load() != 0 {
		t.Fatal("crash recovery sent a create request")
	}
	view, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
	if err != nil || view.Attention.Classification != "outcome_uncertain" || view.Attention.OutcomeKnown || !view.Attention.DuplicateRisk || view.Resolution.CanClaimManual {
		t.Fatal("uncertain crash outcome was not a duplicate-risk exception", err, view.Attention)
	}
	// A legacy row reset by the retired staff retry keeps its claim forever.
	if _, err = f.base.auth.client.SupplierPurchase.UpdateOneID(purchase.ID).SetPostClaimed(false).SetState("checking").SetIssue("").ClearLeaseUntil().SetLeaseOwner("").Save(ctx); err != nil {
		t.Fatal(err)
	}
	tolerated(t, worker.Dispatch(ctx, purchase.ID))
	row, err := f.base.auth.client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.State != "held" || row.Issue != "submission_already_claimed" || provider.calls.Load() != 0 {
		t.Fatal("reset obligation escaped the permanent claim", err)
	}
}

// Only matching, complete supplier evidence completes the customer order.
func TestSupplierSingleSubmissionVerifiedSuccessCompletesOnce(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	if err := worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	customer, err := f.base.auth.client.Order.Get(ctx, id)
	if err != nil || customer.State == order.StateCompleted {
		t.Fatal("accepted create response completed the order", err)
	}
	one := suppliers.Decimal("1")
	provider.result.Status, provider.result.Delivered = "completed", &one
	for range 3 {
		f.base.auth.clock.Add(120)
		tolerated(t, worker.Reconcile(ctx, purchase.ID))
	}
	customer, err = f.base.auth.client.Order.Get(ctx, id)
	if err != nil || customer.State != order.StateCompleted {
		t.Fatal("verified delivery did not complete", err)
	}
	completions, err := f.base.auth.client.OrderEvent.Query().Where(orderevent.OrderIDEQ(id), orderevent.ActionEQ("approve_completion")).Count(ctx)
	if err != nil || completions != 1 || provider.calls.Load() != 1 {
		t.Fatal("completion was not recorded exactly once", completions, err)
	}
}

func TestSupplierSingleSubmissionMigrationStartupReadiness(t *testing.T) {
	db := testDB(t)
	migration := runner(t, db)
	if err := migration.Apply(t.Context(), 57); err != nil {
		t.Fatal(err)
	}
	if database.Ready(t.Context(), db) == nil {
		t.Fatal("schema57 accepted by schema58 application")
	}
	if err := migration.Apply(t.Context(), 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(t.Context(), db); err != nil {
		t.Fatal(err)
	}
	if _, err := db.ExecContext(t.Context(), "ALTER TABLE shop_public_identities DROP INDEX shop_public_identity_listing"); err != nil {
		t.Fatal(err)
	}
	if database.Ready(t.Context(), db) == nil {
		t.Fatal("missing one-listing identity fence accepted")
	}
}

// tolerated accepts a fenced no-op (conflict) but fails on any other error.
func tolerated(t *testing.T, err error) {
	t.Helper()
	if err != nil && !errors.Is(err, supply.ErrConflict) {
		t.Fatal(err)
	}
}
