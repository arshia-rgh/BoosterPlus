//go:build integration

package integration

import (
	"errors"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

func selectedNative(t *testing.T, f *routingPrepareFixture) *ent.SupplierPurchase {
	t.Helper()
	plan := prepareRoutingPlan(t, f)
	fundRoutingPlan(t, f)
	if err := f.worker.RoutePaid(t.Context(), plan.ID); err != nil {
		t.Fatal(err)
	}
	selected, err := f.base.auth.client.SupplierRoutingPlan.Get(t.Context(), plan.ID)
	if err != nil || selected.SelectedPurchaseID == nil {
		t.Fatal("missing selected native purchase", err)
	}
	purchase, err := f.base.auth.client.SupplierPurchase.Get(t.Context(), *selected.SelectedPurchaseID)
	if err != nil || purchase.ConnectionID != string(suppliers.FazerProduction) {
		t.Fatal("wrong supplier selected", err)
	}
	return purchase
}

func TestSupplierFazerDispatchAndGETCompletionPreservePaidPrice(t *testing.T) {
	f, native := nativeFazerSetup(t)
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	native.amount = "20" // Supplier price race exceeds the accepted customer total.
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || !row.PostClaimed || row.State != "pending" || row.ProviderID != nil || native.posts != 1 {
		t.Fatal("POST became fulfillment or was not fenced", err)
	}
	request, err := client.SupplierNativeAttempt.Get(ctx, purchase.AttemptID)
	if err != nil || request.PublicID == nil || *request.PublicID != "ord-123" {
		t.Fatal("native correlation not saved", err)
	}
	secret, err := client.SecretBundle.Get(ctx, request.RequestSecretID)
	if err != nil || strings.Contains(string(secret.EncryptedPayload), "synthetic-private-player") {
		t.Fatal("request not encrypted", err)
	}
	native.status = "completed"
	nativeAdvance(f)
	if err = f.worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err = client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.State != "completed" || row.ActualCost != "20" || row.AmountMinor != "1234" || native.posts != 1 {
		t.Fatal("cost race charged customer or suppressed verified delivery", err)
	}
	if err = f.worker.Dispatch(ctx, purchase.ID); err != nil && !errors.Is(err, supply.ErrConflict) {
		t.Fatal(err)
	}
	if native.posts != 1 {
		t.Fatal("completed purchase POST repeated")
	}
}

func TestSupplierFazerLostPOSTUsesPacedHistoryAndNeverResends(t *testing.T) {
	f, native := nativeFazerSetup(t)
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	native.loseResponse, native.noOrder = true, true
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	nativeAdvance(f)
	if err := f.worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	if native.lists != 1 {
		t.Fatal("history not queried")
	}
	if err := f.worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	if native.lists != 1 {
		t.Fatal("merchant read pacing bypassed")
	}
	// Seven-day provider retention cannot reset our permanent claim.
	f.base.auth.clock.Add(8 * 24 * 3600)
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	if native.posts != 1 {
		t.Fatal("absence or idempotency expiry replayed POST")
	}
	native.noOrder = false
	nativeAdvance(f)
	if err := f.worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	entry, err := client.SupplierNativeAttempt.Get(ctx, purchase.AttemptID)
	if err != nil || entry.PublicID == nil {
		t.Fatal("found history not retained", err)
	}
	native.status = "completed"
	nativeAdvance(f)
	if err = f.worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.State != "completed" || native.posts != 1 || native.details != 1 {
		t.Fatal("full GET reconciliation failed", err)
	}
}

func TestSupplierFazerHTTPFailureAndTerminalFailureNeverSwitchSupplier(t *testing.T) {
	f, native := nativeFazerSetup(t)
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	native.HTTPError = 422
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.State != "unresolved" || row.ProviderID != nil {
		t.Fatal("HTTP status became safe retry", err)
	}
	native.status, native.fail = "failed", "Private supplier account/region mismatch"
	nativeAdvance(f)
	if err = f.worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	nativeAdvance(f)
	if err = f.worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err = client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.State != "failed" || row.Issue != "" || native.posts != 1 || f.provider.calls.Load() != 0 {
		t.Fatal("terminal failure retried/fell back", err)
	}
	entry, err := client.SupplierAttempt.Get(ctx, purchase.AttemptID)
	if err != nil || entry.Disposition != "terminal" || entry.ErrorSecretID == "" || entry.ObservationSecretID != entry.ErrorSecretID {
		t.Fatal("private diagnostic history lost", err)
	}
	staff, err := f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, purchase.OrderID, 0)
	if err != nil || staff.CanRetry {
		t.Fatal("uncertified native retry enabled", err)
	}
	events, err := client.OrderEvent.Query().All(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, event := range events {
		if strings.Contains(event.Message, "supplier") || strings.Contains(event.Message, native.fail) {
			t.Fatal("private failure exposed")
		}
	}
}
