//go:build integration

package integration

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

func (p *purchaseProvider) Balance(context.Context) (suppliers.Decimal, error) {
	if p.balance == "" {
		return "1000", nil
	}
	return p.balance, nil
}

func TestNexusRetryPaidOrderConcurrencyAndAttemptHistory(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	provider.createErr = &suppliers.CreateFailure{Status: 400, Code: "NOT_ENOUGH_SHOP_BALANCE"}
	if err := worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	owner := f.base.admin
	promoted, promoteErr := f.base.auth.client.User.UpdateOneID(owner.User.ID).SetRole(identity.RoleOwner).Save(ctx)
	if promoteErr != nil {
		t.Fatal(promoteErr)
	}
	owner.User = promoted
	view, err := worker.StaffPurchase(ctx, f.base.auth.service, owner, id, 0)
	if err != nil || !view.CanRetry || len(view.Attempts) != 1 || view.Code != "NOT_ENOUGH_SHOP_BALANCE" {
		t.Fatal("missing retry", err, view)
	}
	row, err := f.base.auth.client.Order.Get(ctx, id)
	if err != nil || row.State != order.StateInProgress {
		t.Fatal("recoverable failure exposed as failed", err)
	}
	provider.balance = "0"
	input := supply.RetryInput{Version: view.Version, RequestID: uuid.NewString()}
	if err = worker.Retry(ctx, f.base.auth.service, owner, id, input); !errors.Is(err, supply.ErrBalance) {
		t.Fatal("unfunded retry queued", err)
	}
	provider.balance = "1000"
	var wg sync.WaitGroup
	for range 6 {
		wg.Go(func() {
			if e := worker.Retry(ctx, f.base.auth.service, owner, id, input); e != nil {
				t.Error(e)
			}
		})
	}
	wg.Wait()
	if provider.calls.Load() != 1 {
		t.Fatal("retry endpoint dispatched directly")
	}
	current, err := f.base.auth.client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || current.AttemptID != input.RequestID || current.PostClaimed {
		t.Fatal("retry not durably prepared", err)
	}
	count, err := f.base.auth.client.SupplierAttempt.Query().Where(supplierattempt.PurchaseIDEQ(purchase.ID)).Count(ctx)
	if err != nil || count != 2 {
		t.Fatal("duplicate attempts", count, err)
	}
	provider.createErr = nil
	provider.result.Reference = input.RequestID
	provider.result.ID = "102"
	if err = worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	for range 3 {
		if err = worker.Dispatch(ctx, purchase.ID); err != nil {
			t.Fatal(err)
		}
	}
	if provider.calls.Load() != 2 {
		t.Fatal("duplicate POST", provider.calls.Load())
	}
	if err = worker.Retry(ctx, f.base.auth.service, owner, id, input); err != nil || provider.calls.Load() != 2 {
		t.Fatal("lost retry response repeated purchase", err)
	}
	provider.result.Status = "completed"
	if err = worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err = f.base.auth.client.Order.Get(ctx, id)
	if err != nil || row.State != order.StateCompleted {
		t.Fatal("retried order did not complete", err)
	}
	allocations, err := f.base.auth.client.PaymentAllocation.Query().Count(ctx)
	if err != nil || allocations != 1 {
		t.Fatal("customer paid again", allocations, err)
	}
}

func TestNexusRetryRejectsUncertaintyTerminalPartialAndWrongRoles(t *testing.T) {
	for _, scenario := range []string{"unknown", "partial", "unconfirmed", "region", "already_owned"} {
		t.Run(scenario, func(t *testing.T) {
			f := paymentDB(t)
			ctx := t.Context()
			worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
			payPurchase(t, f, id)
			switch scenario {
			case "unknown":
				provider.createErr = suppliers.ErrAmbiguous
			case "partial":
				a, b := suppliers.Decimal("1"), suppliers.Decimal("0.5")
				provider.result.Status = "partially_completed"
				provider.result.Requested = &a
				provider.result.Delivered = &b
			case "unconfirmed":
				provider.result.Status = "failed"
				provider.result.Reason = "DELIVERY_UNCONFIRMED"
			case "region":
				provider.createErr = &suppliers.CreateFailure{Status: 400, Code: "REGION_RESTRICTED"}
			case "already_owned":
				provider.result.Status = "failed"
				provider.result.Reason = "PRODUCT_ALREADY_BOUGHT"
			}
			if err := worker.Dispatch(ctx, purchase.ID); err != nil {
				t.Fatal(err)
			}
			admin := f.base.admin
			view, err := worker.StaffPurchase(ctx, f.base.auth.service, admin, id, 0)
			if err != nil || view.CanRetry {
				t.Fatal("unsafe retry exposed", err)
			}
			// The new staff decision path does not relax retry evidence. Only
			// confirmed no-delivery refusals allow manual takeover; partial
			// delivery still blocks replacement and completion.
			wantManual := scenario == "region" || scenario == "already_owned"
			if view.Resolution.CanClaimManual != wantManual || view.Resolution.CanComplete || view.Resolution.State != "" || scenario == "partial" && view.Resolution.CanFail {
				t.Fatal("staff resolution weakened delivery evidence", scenario, view.Resolution)
			}
			if err = worker.Retry(ctx, f.base.auth.service, admin, id, supply.RetryInput{Version: view.Version, RequestID: uuid.NewString()}); !errors.Is(err, supply.ErrConflict) {
				t.Fatal("unsafe retry accepted", err)
			}
			if _, err = worker.StaffPurchase(ctx, f.base.auth.service, f.base.buyer, id, 0); !errors.Is(err, identity.ErrForbidden) {
				t.Fatal("customer accessed staff evidence", err)
			}
			if err = worker.Retry(ctx, f.base.auth.service, f.base.buyer, id, supply.RetryInput{Version: view.Version, RequestID: uuid.NewString()}); !errors.Is(err, identity.ErrForbidden) {
				t.Fatal("customer retried", err)
			}
			if provider.calls.Load() != 1 {
				t.Fatal("duplicate purchase")
			}
		})
	}
}

func TestNexusRetryPrivacyAuthorityExpiryAndPaymentHold(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	provider.result.Status = "failed"
	provider.result.Reason = "NOT_ENOUGH_STOCK"
	provider.result.ErrorEvidence = json.RawMessage(`{"errorCode":"NOT_ENOUGH_STOCK","errorMessage":"synthetic staff-only diagnostic","availableAmount":0}`)
	if err := worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	admin := f.base.admin
	view, err := worker.StaffPurchase(ctx, f.base.auth.service, admin, id, 0)
	if err != nil || !view.CanRetry {
		t.Fatal("administrator cannot retry", err)
	}
	evidence, err := worker.Diagnostics(ctx, f.base.auth.service, admin, id, purchase.ID)
	if err != nil || len(evidence.Responses) != 1 {
		t.Fatal("staff diagnostic unavailable", err)
	}
	secrets, err := f.base.auth.client.SecretBundle.Query().All(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, secret := range secrets {
		if strings.Contains(string(secret.EncryptedPayload), "synthetic staff-only") {
			t.Fatal("plaintext diagnostic storage")
		}
	}
	if _, err = worker.Diagnostics(ctx, f.base.auth.service, f.base.buyer, id, purchase.ID); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("customer diagnostic leak", err)
	}
	if _, err = f.base.auth.client.Order.UpdateOneID(id).SetState(order.StateOnHold).AddVersion(1).Save(ctx); err != nil {
		t.Fatal(err)
	}
	input := supply.RetryInput{Version: view.Version, RequestID: uuid.NewString()}
	if err = worker.Retry(ctx, f.base.auth.service, admin, id, input); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("manual hold bypassed", err)
	}
	f.base.auth.clock.Add(int64(31 * 24 * time.Hour / time.Second))
	if _, err = worker.Diagnostics(ctx, f.base.auth.service, admin, id, purchase.ID); err == nil {
		t.Fatal("expired staff session used")
	}
}

func TestNexusRetryOldCallbackCannotCompleteReplacement(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	provider.result.Status = "failed"
	provider.result.Reason = "PROVIDER_CANCELLED"
	if err := worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	admin := f.base.admin
	view, err := worker.StaffPurchase(ctx, f.base.auth.service, admin, id, 0)
	if err != nil || !view.CanRetry {
		t.Fatal(err)
	}
	input := supply.RetryInput{Version: view.Version, RequestID: uuid.NewString()}
	if err = worker.Retry(ctx, f.base.auth.service, admin, id, input); err != nil {
		t.Fatal(err)
	}
	// The old reference later claims delivery. No replacement POST may happen.
	provider.result.Status = "completed"
	provider.result.Reason = ""
	payload, marshalErr := json.Marshal(map[string]string{"purchase_id": purchase.ID, "attempt_id": purchase.ID, "provider_id": "101"})
	if marshalErr != nil {
		t.Fatal(marshalErr)
	}
	if err = worker.ReconcileHandler()(ctx, jobs.Job{Payload: payload}); err != nil {
		t.Fatal(err)
	}
	if err = worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err := f.base.auth.client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.Issue != "previous_attempt_changed" || provider.calls.Load() != 1 {
		t.Fatal("old delivery triggered duplicate", err)
	}
}

func TestNexusRetryMigrationStartupReadiness(t *testing.T) {
	db := testDB(t)
	migration := runner(t, db)
	if err := migration.Apply(t.Context(), 51); err != nil {
		t.Fatal(err)
	}
	if database.Ready(t.Context(), db) == nil {
		t.Fatal("old schema accepted")
	}
	if err := migration.Apply(t.Context(), 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(t.Context(), db); err != nil {
		t.Fatal(err)
	}
	if _, err := db.ExecContext(t.Context(), "ALTER TABLE supplier_attempts DROP INDEX supplier_attempt_number"); err != nil {
		t.Fatal(err)
	}
	if database.Ready(t.Context(), db) == nil {
		t.Fatal("missing attempt fence accepted")
	}
}

func TestNexusRetryHistoricalSignalFencesThenResumesOnlyAuthorizedAttempt(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	provider.result.Status = "failed"
	provider.result.Reason = "PROVIDER_CANCELLED"
	if err := worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	admin := f.base.admin
	view, err := worker.StaffPurchase(ctx, f.base.auth.service, admin, id, 0)
	if err != nil || !view.CanRetry {
		t.Fatal(err)
	}
	input := supply.RetryInput{Version: view.Version, RequestID: uuid.NewString()}
	if err = worker.Retry(ctx, f.base.auth.service, admin, id, input); err != nil {
		t.Fatal(err)
	}
	if err = worker.RecordStatusSignal(ctx, suppliers.NexusSandbox, []byte("synthetic"), []string{"synthetic-signature"}); err != nil {
		t.Fatal(err)
	}
	row, err := f.base.auth.client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.Issue != "previous_attempt_pending" {
		t.Fatal("historical signal did not fence", err)
	}
	if err = worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	if provider.calls.Load() != 1 {
		t.Fatal("replacement sent before old attempt verified")
	}
	payload, marshalErr := json.Marshal(map[string]string{"purchase_id": purchase.ID, "attempt_id": purchase.ID, "provider_id": "101"})
	if marshalErr != nil {
		t.Fatal(marshalErr)
	}
	if err = worker.ReconcileHandler()(ctx, jobs.Job{Payload: payload}); err != nil {
		t.Fatal(err)
	}
	row, err = f.base.auth.client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.Issue != "" || row.State != "checking" {
		t.Fatal("verified old failure did not release authorized attempt", err)
	}
	provider.result.Reference = input.RequestID
	provider.result.ID = "102"
	provider.result.Status = "pending"
	provider.result.Reason = ""
	if err = worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	if provider.calls.Load() != 2 {
		t.Fatal("authorized retry not dispatched exactly once")
	}
}

func TestNexusRetryNewSignalRevokesEligibilityUntilAuthoritativeRead(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	provider.result.Status = "failed"
	provider.result.Reason = "PROVIDER_CANCELLED"
	if err := worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	admin := f.base.admin
	view, err := worker.StaffPurchase(ctx, f.base.auth.service, admin, id, 0)
	if err != nil || !view.CanRetry {
		t.Fatal(err)
	}
	if err = worker.RecordStatusSignal(ctx, suppliers.NexusSandbox, []byte("synthetic"), []string{"synthetic-signature"}); err != nil {
		t.Fatal(err)
	}
	if err = worker.Retry(ctx, f.base.auth.service, admin, id, supply.RetryInput{Version: view.Version, RequestID: uuid.NewString()}); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("stale retry ignored new signal", err)
	}
	provider.result.Status = "completed"
	provider.result.Reason = ""
	if err = worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	view, err = worker.StaffPurchase(ctx, f.base.auth.service, admin, id, 0)
	if err != nil || view.CanRetry || view.Issue != "terminal_state_changed" {
		t.Fatal("contradictory terminal result permitted retry", err)
	}
	if provider.calls.Load() != 1 {
		t.Fatal("duplicate purchase")
	}
}

func TestNexusRetryDifferentRequestsCannotPurchaseTwice(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	provider.createErr = &suppliers.CreateFailure{Status: 400, Code: "NOT_ENOUGH_SHOP_BALANCE"}
	if err := worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	view, err := worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, id, 0)
	if err != nil || !view.CanRetry {
		t.Fatal("retry unavailable", err)
	}
	results := make(chan error, 6)
	var group sync.WaitGroup
	for range 6 {
		group.Go(func() {
			results <- worker.Retry(ctx, f.base.auth.service, f.base.admin, id, supply.RetryInput{Version: view.Version, RequestID: uuid.NewString()})
		})
	}
	group.Wait()
	close(results)
	accepted := 0
	for result := range results {
		if result == nil {
			accepted++
		} else if !errors.Is(result, supply.ErrConflict) {
			t.Fatal(result)
		}
	}
	if accepted != 1 {
		t.Fatal("independent requests accepted", accepted)
	}
	count, err := f.base.auth.client.SupplierAttempt.Query().Where(supplierattempt.PurchaseIDEQ(purchase.ID)).Count(ctx)
	if err != nil || count != 2 {
		t.Fatal("duplicate attempt", count, err)
	}
	current, err := f.base.auth.client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil {
		t.Fatal(err)
	}
	provider.createErr = nil
	provider.result.Reference, provider.result.ID = current.AttemptID, "102"
	for range 3 {
		if err = worker.Dispatch(ctx, purchase.ID); err != nil {
			t.Fatal(err)
		}
	}
	if provider.calls.Load() != 2 {
		t.Fatal("duplicate supplier purchase", provider.calls.Load())
	}
}
