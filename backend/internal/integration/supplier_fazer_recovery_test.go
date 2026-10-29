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

func TestSupplierFazerRecoveryBudgetAndRestartNeverCreateNewPurchase(t *testing.T) {
	f, native := nativeFazerSetup(t)
	native.nativeWire = true
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	native.loseResponse = true
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	for i := 1; i <= 3; i++ {
		nativeAdvance(f)
		restarted, err := supply.NewPurchaser(client, f.keys, []supply.PurchaseProvider{f.provider}, true, func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
		if err != nil {
			t.Fatal(err)
		}
		if err = restarted.AddNativeFazer(native, true); err != nil {
			t.Fatal(err)
		}
		if err = restarted.Dispatch(ctx, purchase.ID); err != nil {
			t.Fatal(err)
		}
		entry, err := client.SupplierNativeAttempt.Get(ctx, purchase.AttemptID)
		if err != nil || entry.ReplayCount != i || entry.LastReplayAt == nil || native.posts != i+1 || native.charges != 1 || native.lists != 0 {
			t.Fatal("durable replay budget/charge changed", err)
		}
	}
	native.loseResponse = false
	nativeAdvance(f)
	if err := f.worker.Dispatch(ctx, purchase.ID); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("exhausted recovery resumed", err)
	}
	row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.Issue != "recovery_review" || native.posts != 4 || native.charges != 1 || f.provider.calls.Load() != 0 {
		t.Fatal("exhausted attempt purchased again", err)
	}
	customer, err := client.Order.Get(ctx, purchase.OrderID)
	if err != nil || customer.State == order.StateCancelled {
		t.Fatal("recovery failure failed customer automatically", err)
	}
	staffView, viewErr := shopStore(f.base).Delivery(ctx, f.base.admin, purchase.OrderID, true)
	if viewErr != nil || staffView.Supplier == nil || !staffView.Supplier.NeedsReview {
		t.Fatal("stopped recovery appears to keep checking in staff delivery", viewErr)
	}
	customerView, viewErr := shopStore(f.base).Delivery(ctx, f.base.buyer, purchase.OrderID, false)
	if viewErr != nil || customerView.Supplier == nil || customerView.State != "pending" || !customerView.Supplier.Delayed || customerView.Supplier.FailureMessage != "" {
		t.Fatal("stopped recovery exposed an automatic customer failure", viewErr)
	}
	if n, err := client.SupplierPurchase.Query().Count(ctx); err != nil || n != 1 {
		t.Fatal("second purchase created", err)
	}
	if n, err := client.PaymentAllocation.Query().Count(ctx); err != nil || n != 1 {
		t.Fatal("second customer charge", err)
	}
}

func TestSupplierFazerRecoveryStopsAtExpiryAndLegacyDefault(t *testing.T) {
	for _, mode := range []string{"expired", "future time", "legacy default", "changed digest"} {
		t.Run(mode, func(t *testing.T) {
			f, native := nativeFazerSetup(t)
			purchase := selectedNative(t, f)
			ctx, client := t.Context(), f.base.auth.client
			native.loseResponse = true
			if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
				t.Fatal(err)
			}
			native.loseResponse = false
			nativeAdvance(f)
			switch mode {
			case "expired":
				f.base.auth.clock.Add(6 * 24 * 3600)
			case "future time":
				f.base.auth.clock.Add(-600)
			case "legacy default":
				if _, err := client.SupplierNativeAttempt.UpdateOneID(purchase.AttemptID).SetReplayAllowed(false).Save(ctx); err != nil {
					t.Fatal(err)
				}
			case "changed digest":
				if _, err := client.ExecContext(ctx, "UPDATE supplier_native_attempts SET request_digest=? WHERE id=?", "changed", purchase.AttemptID); err != nil {
					t.Fatal(err)
				}
			}
			if err := f.worker.Dispatch(ctx, purchase.ID); err != nil && !errors.Is(err, supply.ErrConflict) {
				t.Fatal(err)
			}
			if native.posts != 1 || native.charges != 1 || native.lists != 0 || f.provider.calls.Load() != 0 {
				t.Fatal("expired or changed attempt replayed")
			}
		})
	}
}

func TestSupplierFazerRecoveryRechecksPricePaymentAndOwnerPause(t *testing.T) {
	for _, mode := range []string{"price", "unavailable", "pause before", "pause after account", "cancel after account", "budget after account", "manual hold after account", "deadline after account"} {
		t.Run(mode, func(t *testing.T) {
			f, native := nativeFazerSetup(t)
			purchase := selectedNative(t, f)
			ctx, client := t.Context(), f.base.auth.client
			native.loseResponse = true
			if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
				t.Fatal(err)
			}
			native.loseResponse = false
			nativeAdvance(f)
			change := func() {
				switch mode {
				case "pause before", "pause after account":
					if _, err := client.SupplierConnection.UpdateOneID(string(suppliers.FazerProduction)).SetPurchasesEnabled(false).Save(ctx); err != nil {
						t.Error(err)
					}
				case "cancel after account":
					if _, err := client.Order.UpdateOneID(purchase.OrderID).SetState(order.StateCancelled).Save(ctx); err != nil {
						t.Error(err)
					}
				case "budget after account":
					if _, err := client.SupplierNativeAttempt.UpdateOneID(purchase.AttemptID).SetReplayCount(3).Save(ctx); err != nil {
						t.Error(err)
					}
				case "manual hold after account":
					if _, err := client.SupplierPurchase.UpdateOneID(purchase.ID).SetState("held").SetIssue("identity_mismatch").AddVersion(1).Save(ctx); err != nil {
						t.Error(err)
					}
				case "deadline after account":
					f.base.auth.clock.Add(6 * 24 * 3600)
				}
			}
			switch mode {
			case "price":
				f.fazer.quote.TotalCost = "20"
			case "unavailable":
				f.fazer.quoteErr = suppliers.ErrUnavailable
			case "pause before":
				change()
			default:
				native.afterAccount = change
			}
			if err := f.worker.Dispatch(ctx, purchase.ID); err != nil && !errors.Is(err, supply.ErrConflict) {
				t.Fatal(err)
			}
			if native.posts != 1 || native.charges != 1 || native.lists != 0 || f.provider.calls.Load() != 0 {
				t.Fatal("final guard allowed unsafe recovery")
			}
		})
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

func TestSupplierFazerRecoveryHonorsBackoffWithoutLosingAuthority(t *testing.T) {
	f, native := nativeFazerSetup(t)
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	native.HTTPError, native.retryAfter = 429, "600"
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	native.HTTPError = 0
	f.base.auth.clock.Add(30)
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	entry, err := client.SupplierNativeAttempt.Get(ctx, purchase.AttemptID)
	if err != nil || !entry.ReplayAllowed || entry.ReplayCount != 0 || native.posts != 1 {
		t.Fatal("early job bypassed backoff or erased authority", err)
	}
	f.base.auth.clock.Add(570)
	if err = f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	if native.posts != 2 || native.charges != 1 {
		t.Fatal("due recovery did not use same purchase")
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
	if err != nil || row.Issue != "recovery_review" {
		t.Fatal("blocked initial dispatch lost review hold", err)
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

func TestSupplierFazerConcurrentRecoveryKeepsOneChargeAndClaim(t *testing.T) {
	f, native := nativeFazerSetup(t)
	native.nativeWire = true
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	native.loseResponse = true
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	native.loseResponse = false
	nativeAdvance(f)
	var workers sync.WaitGroup
	for range 4 {
		workers.Go(func() {
			if err := f.worker.Dispatch(ctx, purchase.ID); err != nil && !errors.Is(err, supply.ErrConflict) {
				t.Error(err)
			}
		})
	}
	workers.Wait()
	entry, err := client.SupplierNativeAttempt.Get(ctx, purchase.AttemptID)
	if err != nil || entry.ReplayCount != 1 || entry.PublicID == nil || native.posts != 2 || native.charges != 1 || native.lists != 0 || f.provider.calls.Load() != 0 {
		t.Fatal("concurrent recovery duplicated obligation", err)
	}
}

func TestSupplierFazerRecoverySeesNewMerchantBackoffAfterAccountRead(t *testing.T) {
	f, native := nativeFazerSetup(t)
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	native.loseResponse = true
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	native.loseResponse = false
	nativeAdvance(f)
	next := time.Unix(f.base.auth.clock.Load(), 0).Add(10 * time.Minute)
	native.afterAccount = func() {
		if _, err := client.SupplierReadSlot.UpdateOneID(purchase.MerchantID).SetNextAt(next).Save(ctx); err != nil {
			t.Error(err)
		}
	}
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	entry, err := client.SupplierNativeAttempt.Get(ctx, purchase.AttemptID)
	row, readErr := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || readErr != nil || !entry.ReplayAllowed || entry.ReplayCount != 0 || !row.NextCheck.Equal(next) || native.posts != 1 {
		t.Fatal("merchant backoff ignored or disabled recovery", err, readErr)
	}
}
