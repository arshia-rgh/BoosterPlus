//go:build integration

package integration

import (
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

// A lost creation response is an uncertain outcome. No restart, queue
// redelivery, maintenance pass or elapsed time ever sends the purchase again,
// with the same key or any other.
func TestSupplierFazerLostPOSTIsNeverReplayed(t *testing.T) {
	f, native := nativeFazerSetup(t)
	native.nativeWire = true
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	native.loseResponse = true
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	native.loseResponse = false
	// Checked before the simulated days below outlast the staff session.
	staffView, viewErr := shopStore(f.base).Delivery(ctx, f.base.admin, purchase.OrderID, true)
	if viewErr != nil || staffView.Supplier == nil || !staffView.Supplier.NeedsReview {
		t.Fatal("staff delivery does not show the review", viewErr)
	}
	for range 3 {
		nativeAdvance(f)
		f.base.auth.clock.Add(int64(48 * time.Hour / time.Second))
		restarted, err := supply.NewPurchaser(client, f.keys, []supply.PurchaseProvider{f.provider}, true, func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
		if err != nil {
			t.Fatal(err)
		}
		if err = restarted.AddNativeFazer(native, true); err != nil {
			t.Fatal(err)
		}
		if err = restarted.Dispatch(ctx, purchase.ID); !errors.Is(err, supply.ErrConflict) {
			t.Fatal("uncertain outcome was not held for staff", err)
		}
		if err = restarted.Maintain(ctx); err != nil {
			t.Fatal(err)
		}
	}
	entry, err := client.SupplierNativeAttempt.Get(ctx, purchase.AttemptID)
	if err != nil || entry.ReplayAllowed || entry.ReplayCount != 0 || entry.PublicID != nil || native.posts != 1 || native.charges != 1 || native.lists != 0 || f.provider.calls.Load() != 0 {
		t.Fatal("lost response was replayed or switched supplier", err)
	}
	row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.State != "held" || row.Issue != "create_uncertain_review" {
		t.Fatal("uncertain outcome not held", err)
	}
	customer, err := client.Order.Get(ctx, purchase.OrderID)
	if err != nil || customer.State == order.StateCancelled || customer.State == order.StateOnHold || customer.State == order.StateCompleted {
		t.Fatal("uncertain outcome changed the customer order", err)
	}
	customerView, viewErr := shopStore(f.base).Delivery(ctx, f.base.buyer, purchase.OrderID, false)
	if viewErr != nil || customerView.Supplier == nil || customerView.State != "pending" || !customerView.Supplier.Delayed || customerView.Supplier.NeedsReview || customerView.Supplier.FailureMessage != "" {
		t.Fatal("uncertain outcome exposed to the customer as review or failure", viewErr)
	}
	if n, err := client.PaymentAllocation.Query().Count(ctx); err != nil || n != 1 {
		t.Fatal("second customer charge", err)
	}
}

// Pre-migration attempts that still record replay authority gain nothing:
// no executable path reads it any more.
func TestSupplierFazerLegacyReplayAuthorityIsInert(t *testing.T) {
	f, native := nativeFazerSetup(t)
	native.nativeWire = true
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	native.HTTPError, native.retryAfter = 429, "600"
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	native.HTTPError = 0
	if _, err := client.SupplierNativeAttempt.UpdateOneID(purchase.AttemptID).SetReplayAllowed(true).SetReplayCount(0).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := client.SupplierPurchase.UpdateOneID(purchase.ID).SetState("unresolved").SetIssue("create_uncertain").Save(ctx); err != nil {
		t.Fatal(err)
	}
	var workers sync.WaitGroup
	for range 4 {
		workers.Go(func() {
			if err := f.worker.Dispatch(ctx, purchase.ID); err != nil && !errors.Is(err, supply.ErrConflict) {
				t.Error(err)
			}
		})
	}
	workers.Wait()
	for range 2 {
		f.base.auth.clock.Add(700)
		if err := f.worker.Maintain(ctx); err != nil {
			t.Fatal(err)
		}
	}
	entry, err := client.SupplierNativeAttempt.Get(ctx, purchase.AttemptID)
	if err != nil || entry.ReplayAllowed || native.posts != 1 || f.provider.calls.Load() != 0 {
		t.Fatal("legacy replay authority caused another POST", err, native.posts)
	}
}

func TestSupplierFazerNativeTerminalFailureStaysPrivateAndNeedsStaff(t *testing.T) {
	f, native := nativeFazerSetup(t)
	native.nativeWire = true
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	native.status, native.fail = "failed", "Synthetic invalid region"
	nativeAdvance(f)
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.ProviderStatus != "failed" || row.State != "failed" || native.posts != 1 || native.charges != 1 {
		t.Fatal("private terminal evidence missing", err)
	}
	customer, err := client.Order.Get(ctx, purchase.OrderID)
	if err != nil || customer.State == order.StateCancelled {
		t.Fatal("supplier failed customer automatically", err)
	}
}

func TestSupplierFazerInitialDispatchRechecksPauseAfterMerchantRead(t *testing.T) {
	f, native := nativeFazerSetup(t)
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	native.afterAccount = func() {
		if _, err := client.SupplierConnection.UpdateOneID(string(suppliers.FazerProduction)).SetPurchasesEnabled(false).Save(ctx); err != nil {
			t.Error(err)
		}
	}
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	if native.posts != 0 || native.charges != 0 {
		t.Fatal("pause during account read still purchased")
	}
	row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.Issue != "create_not_sent" || row.State != "held" || row.CreateClaimedAt == nil {
		t.Fatal("blocked initial dispatch lost review hold", err)
	}
	// Known unsent: staff may safely deliver manually; it is never sent later.
	view, err := f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, purchase.OrderID, 0)
	if err != nil || view.Attention.Classification != "not_submitted" || !view.Attention.OutcomeKnown || view.Attention.DuplicateRisk || !view.Resolution.CanClaimManual || view.Resolution.UncertainOutcome {
		t.Fatal("unsent request was not a safe staff exception", err, view.Attention)
	}
	if _, err = client.SupplierConnection.UpdateOneID(string(suppliers.FazerProduction)).SetPurchasesEnabled(true).Save(ctx); err != nil {
		t.Fatal(err)
	}
	native.afterAccount = nil
	for range 3 {
		nativeAdvance(f)
		tolerated(t, f.worker.Dispatch(ctx, purchase.ID))
		if err = f.worker.Maintain(ctx); err != nil {
			t.Fatal(err)
		}
	}
	if native.posts != 0 || native.charges != 0 {
		t.Fatal("unsent obligation was submitted later")
	}
}

func TestSupplierFazerLateCreationPreservesManualHoldAndPrivateReceipt(t *testing.T) {
	f, native := nativeFazerSetup(t)
	native.nativeWire = true
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	native.afterPost = func() {
		if _, err := client.SupplierPurchase.UpdateOneID(purchase.ID).SetState("held").SetIssue("identity_mismatch").AddVersion(1).Save(ctx); err != nil {
			t.Error(err)
		}
	}
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.State != "held" || row.Issue != "identity_mismatch" || row.ProviderID != nil || native.posts != 1 {
		t.Fatal("late receipt replaced manual decision", err)
	}
	entry, err := client.SupplierAttempt.Get(ctx, purchase.AttemptID)
	if err != nil || entry.ErrorSecretID == "" {
		t.Fatal("late receipt discarded", err)
	}
	native.afterPost = nil
	nativeAdvance(f)
	if err = f.worker.Dispatch(ctx, purchase.ID); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("manual hold repeated purchase", err)
	}
}
