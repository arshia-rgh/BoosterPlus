//go:build integration

package integration

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"strings"
	"sync"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

const nativeSignalSecret = "synthetic-native-callback-secret-1234567890"

type nativeSignalProvider struct {
	*nativeFazerFixture
	verifier *fazercards.PurchaseClient
}

func (p *nativeSignalProvider) WebhookConfigured() bool { return p.verifier.WebhookConfigured() }
func (p *nativeSignalProvider) VerifyWebhook(raw []byte, signatures []string) (fazercards.WebhookHint, error) {
	return p.verifier.VerifyWebhook(raw, signatures)
}

func nativeSignalWorker(t *testing.T, f *routingPrepareFixture, native *nativeFazerFixture, enabled bool) {
	t.Helper()
	// #nosec G101 -- Synthetic fixture credential used only for local webhook verification.
	verifier, err := fazercards.NewPurchaseClient(fazercards.Config{APIKey: "fc_synthetic_test_key", ExpectedAccountPin: native.MerchantID(), WebhookSecret: nativeSignalSecret})
	if err != nil {
		t.Fatal(err)
	}
	worker, err := supply.NewPurchaser(f.base.auth.client, f.keys, []supply.PurchaseProvider{f.provider}, enabled, f.base.now)
	if err != nil {
		t.Fatal(err)
	}
	if err = worker.AddNativeFazer(&nativeSignalProvider{nativeFazerFixture: native, verifier: verifier}, enabled); err != nil {
		t.Fatal(err)
	}
	f.worker = worker
}

func nativeHint(t *testing.T, eventID, publicID, kind string) ([]byte, []string) {
	t.Helper()
	raw, err := json.Marshal(map[string]any{"event": "order.status_changed", "event_id": eventID, "timestamp": "2026-10-28T12:00:00Z", "data": map[string]string{"order_id": publicID, "type": kind, "status": "completed", "previous_status": "processing"}})
	if err != nil {
		t.Fatal(err)
	}
	mac := hmac.New(sha256.New, []byte(nativeSignalSecret))
	if _, err = mac.Write(raw); err != nil {
		t.Fatal(err)
	}
	return raw, []string{"sha256=" + hex.EncodeToString(mac.Sum(nil))}
}

func nativeHintJobs(ctx context.Context, t *testing.T, f *routingPrepareFixture) []jobs.Job {
	t.Helper()
	rows, err := f.base.auth.client.QueryContext(ctx, "SELECT id,kind,payload FROM jobs WHERE idempotency_key LIKE 'fazer-hint:%' ORDER BY created_at,id")
	if err != nil {
		t.Fatal(err)
	}
	defer func() {
		if closeErr := rows.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	}()
	result := []jobs.Job{}
	for rows.Next() {
		var value jobs.Job
		var payload string
		if err = rows.Scan(&value.ID, &value.Kind, &payload); err != nil {
			t.Fatal(err)
		}
		value.Payload = json.RawMessage(payload)
		result = append(result, value)
	}
	if err = rows.Err(); err != nil {
		t.Fatal(err)
	}
	return result
}

func TestSupplierFazerWebhookDeduplicatesHintsAndUsesGETOnlyWhilePaused(t *testing.T) {
	f, native := nativeFazerSetup(t)
	nativeSignalWorker(t, f, native, true)
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	before, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil {
		t.Fatal(err)
	}
	entryBefore, err := client.SupplierAttempt.Get(ctx, purchase.AttemptID)
	if err != nil {
		t.Fatal(err)
	}
	requestBefore, err := client.SupplierNativeAttempt.Get(ctx, purchase.AttemptID)
	if err != nil {
		t.Fatal(err)
	}
	// Creation is paused in both layers; signed hints and GET recovery stay live.
	nativeSignalWorker(t, f, native, false)
	if _, err = client.SupplierConnection.UpdateOneID(string(suppliers.FazerProduction)).SetPurchasesEnabled(false).Save(ctx); err != nil {
		t.Fatal(err)
	}
	raw, signatures := nativeHint(t, "synthetic-first-event", "ord-123", "topup")
	var work sync.WaitGroup
	for range 4 {
		work.Go(func() {
			if signalErr := f.worker.RecordFazerSignal(ctx, raw, signatures); signalErr != nil {
				t.Error(signalErr)
			}
		})
	}
	work.Wait()
	queued := nativeHintJobs(ctx, t, f)
	if len(queued) != 1 || queued[0].Kind != "supplier.reconcile" {
		t.Fatal("duplicate hints created multiple jobs", len(queued))
	}
	for _, private := range []string{"completed", "event_id", "player_id", nativeSignalSecret} {
		if strings.Contains(string(queued[0].Payload), private) {
			t.Fatal("callback data leaked into job")
		}
	}
	after, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || after.Version != before.Version || after.State != before.State || after.ProviderID != nil || after.Delivered != before.Delivered || native.posts != 1 || native.details != 0 || native.lists != 0 {
		t.Fatal("callback trusted delivery or performed network effects", err)
	}
	entryAfter, err := client.SupplierAttempt.Get(ctx, purchase.AttemptID)
	if err != nil || routingPrepareJSON(t, entryBefore) != routingPrepareJSON(t, entryAfter) {
		t.Fatal("callback rewrote attempt", err)
	}
	requestAfter, err := client.SupplierNativeAttempt.Get(ctx, purchase.AttemptID)
	if err != nil || routingPrepareJSON(t, requestBefore) != routingPrepareJSON(t, requestAfter) {
		t.Fatal("callback adopted provider identity", err)
	}
	if err = f.worker.ReconcileHandler()(ctx, queued[0]); err != nil {
		t.Fatal(err)
	}
	after, err = client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || after.State != "pending" || native.details != 1 || native.posts != 1 {
		t.Fatal("signed completed hint overruled authenticated processing evidence", err)
	}
	native.status = "completed"
	nativeAdvance(f)
	raw, signatures = nativeHint(t, "synthetic-later-event", "ord-123", "topup")
	if err = f.worker.RecordFazerSignal(ctx, raw, signatures); err != nil {
		t.Fatal(err)
	}
	queued = nativeHintJobs(ctx, t, f)
	if len(queued) != 2 {
		t.Fatal("distinct later hint lost")
	}
	if err = f.worker.ReconcileHandler()(ctx, queued[1]); err != nil {
		t.Fatal(err)
	}
	after, err = client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || after.State != "completed" || after.AmountMinor != "1234" || native.posts != 1 || f.provider.calls.Load() != 0 {
		t.Fatal("GET completion changed customer price or resubmitted", err)
	}
}

func TestSupplierFazerWebhookUnboundRaceCannotLearnIdentity(t *testing.T) {
	f, native := nativeFazerSetup(t)
	nativeSignalWorker(t, f, native, true)
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	native.loseResponse = true
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	for _, publicID := range []string{"ord-123", "ord-999"} {
		raw, signatures := nativeHint(t, "unbound-"+publicID, publicID, "topup")
		if err := f.worker.RecordFazerSignal(ctx, raw, signatures); err != nil {
			t.Fatal("unbound event should be ignored", err)
		}
	}
	request, err := client.SupplierNativeAttempt.Get(ctx, purchase.AttemptID)
	if err != nil || request.PublicID != nil || request.ProviderID != nil || len(nativeHintJobs(ctx, t, f)) != 0 || native.lists != 0 {
		t.Fatal("callback adopted identity or initiated a scan", err)
	}
	// Read-only checks and later dispatches never send the purchase again; the
	// uncertain outcome stays with staff (single submission, owner 30 October).
	nativeAdvance(f)
	if err = f.worker.Reconcile(ctx, purchase.ID); err != nil && !errors.Is(err, supply.ErrConflict) {
		t.Fatal(err)
	}
	native.loseResponse = false
	nativeAdvance(f)
	if err = f.worker.Dispatch(ctx, purchase.ID); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("uncertain purchase dispatched again", err)
	}
	request, err = client.SupplierNativeAttempt.Get(ctx, purchase.AttemptID)
	if err != nil || request.PublicID != nil || native.posts != 1 || native.charges != 1 || native.lists != 0 {
		t.Fatal("lost purchase was resent or learned an identity", err)
	}
	row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.State != "held" || row.Issue != "create_uncertain_review" {
		t.Fatal("uncertain outcome not held for staff", err)
	}

}

func TestSupplierFazerWebhookRejectsCrossMerchantAndConflictingBindings(t *testing.T) {
	f, native := nativeFazerSetup(t)
	nativeSignalWorker(t, f, native, true)
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	raw, signatures := nativeHint(t, "bound-event", "ord-123", "topup")
	if err := f.worker.RecordFazerSignal(ctx, raw, []string{"sha256=" + strings.Repeat("0", 64)}); !errors.Is(err, suppliers.ErrSignature) {
		t.Fatal("forged event accepted", err)
	}
	for _, test := range []struct {
		name, change, restore string
		args, previous        []any
		ignored               bool
	}{
		{"foreign native merchant", "UPDATE supplier_native_attempts SET merchant_id=? WHERE id=?", "UPDATE supplier_native_attempts SET merchant_id=? WHERE id=?", []any{strings.Repeat("b", 64), purchase.AttemptID}, []any{native.MerchantID(), purchase.AttemptID}, true},
		{"purchase connection", "UPDATE supplier_purchases SET connection_id=? WHERE id=?", "UPDATE supplier_purchases SET connection_id=? WHERE id=?", []any{string(suppliers.NexusProduction), purchase.ID}, []any{string(suppliers.FazerProduction), purchase.ID}, false},
		{"selected attempt changed", "UPDATE supplier_purchases SET attempt_id=? WHERE id=?", "UPDATE supplier_purchases SET attempt_id=? WHERE id=?", []any{f.purchase.ID, purchase.ID}, []any{purchase.AttemptID, purchase.ID}, false},
		{"saved account changed", "UPDATE supplier_connections SET merchant_id=? WHERE id=?", "UPDATE supplier_connections SET merchant_id=? WHERE id=?", []any{strings.Repeat("b", 64), string(suppliers.FazerProduction)}, []any{native.MerchantID(), string(suppliers.FazerProduction)}, false},
	} {
		t.Run(test.name, func(t *testing.T) {
			if _, err := client.ExecContext(ctx, test.change, test.args...); err != nil {
				t.Fatal(err)
			}
			err := f.worker.RecordFazerSignal(ctx, raw, signatures)
			if _, restoreErr := client.ExecContext(ctx, test.restore, test.previous...); restoreErr != nil {
				t.Fatal(restoreErr)
			}
			if (err == nil) != test.ignored || len(nativeHintJobs(ctx, t, f)) != 0 {
				t.Fatal("conflicting callback escaped exact native binding", err)
			}
		})
	}
	raw, signatures = nativeHint(t, "wrong-family", "ord-123", "giftcard")
	if err := f.worker.RecordFazerSignal(ctx, raw, signatures); !errors.Is(err, fazercards.ErrEvidence) || len(nativeHintJobs(ctx, t, f)) != 0 {
		t.Fatal("another family reused a stored native order", err)
	}
	if native.posts != 1 || native.details != 0 || native.lists != 0 {
		t.Fatal("invalid hints performed supplier operations")
	}
}
