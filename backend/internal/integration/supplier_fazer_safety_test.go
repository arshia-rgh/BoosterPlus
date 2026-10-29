//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/secretbundle"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

func TestSupplierFazerPreflightRetryKeepsSelectedSupplierAndPayment(t *testing.T) {
	for _, failure := range []string{"quote unavailable", "price above ceiling"} {
		t.Run(failure, func(t *testing.T) {
			f, native := nativeFazerSetup(t)
			purchase := selectedNative(t, f)
			ctx, client := t.Context(), f.base.auth.client
			if failure == "quote unavailable" {
				f.fazer.quoteErr = suppliers.ErrUnavailable
			} else {
				f.fazer.quote.TotalCost = "20"
			}
			if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
				t.Fatal(err)
			}
			row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
			if err != nil || row.PostClaimed || row.State != "retryable" || native.posts != 0 || f.provider.calls.Load() != 0 {
				t.Fatal("preflight failure submitted or switched provider", err)
			}
			entry, err := client.SupplierAttempt.Get(ctx, purchase.AttemptID)
			if err != nil || entry.State != "preflight_failed" || entry.Disposition != "retry" {
				t.Fatal("preflight proof missing", err)
			}
			view, err := f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, purchase.OrderID, 0)
			if err != nil || !view.CanRetry {
				t.Fatal("safe preflight retry unavailable", err)
			}
			input := supply.RetryInput{Version: view.Version, RequestID: uuid.NewString()}
			for range 2 {
				if err = f.worker.Retry(ctx, f.base.auth.service, f.base.admin, purchase.OrderID, input); err != nil {
					t.Fatal("deliberate retry or request replay failed", err)
				}
			}
			row, err = client.SupplierPurchase.Get(ctx, purchase.ID)
			if err != nil || row.AttemptID != input.RequestID || row.ConnectionID != purchase.ConnectionID || row.MerchantID != purchase.MerchantID || row.PostClaimed || row.AmountMinor != purchase.AmountMinor || row.MaximumCost != purchase.MaximumCost {
				t.Fatal("retry changed selected source or accepted amounts", err)
			}
			if count, countErr := client.SupplierAttempt.Query().Where(supplierattempt.PurchaseIDEQ(purchase.ID)).Count(ctx); countErr != nil || count != 2 {
				t.Fatal("retry request duplicated attempt", count, countErr)
			}
			f.fazer.quoteErr, f.fazer.quote.TotalCost = nil, "1"
			if err = f.worker.Dispatch(ctx, purchase.ID); err != nil {
				t.Fatal(err)
			}
			if native.posts != 1 || native.key != input.RequestID || f.provider.calls.Load() != 0 {
				t.Fatal("retry used wrong attempt or supplier")
			}
			if count, countErr := client.PaymentAllocation.Query().Count(ctx); countErr != nil || count != 1 {
				t.Fatal("retry required new payment", count, countErr)
			}
			if count, countErr := client.SupplierPurchase.Query().Count(ctx); countErr != nil || count != 1 {
				t.Fatal("retry replaced selected obligation", count, countErr)
			}
		})
	}
}

func TestSupplierFazerClaimedAttemptNeverGainsRetryFromDisposition(t *testing.T) {
	f, native := nativeFazerSetup(t)
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	// Even inconsistent persisted classifications must not weaken the native
	// submission fence. Only a proven unclaimed preflight can be retried.
	for _, state := range []string{"preflight_failed", "rejected", "failed"} {
		if _, err := client.SupplierAttempt.UpdateOneID(purchase.AttemptID).SetState(state).SetDisposition("retry").Save(ctx); err != nil {
			t.Fatal(err)
		}
		if _, err := client.SupplierPurchase.UpdateOneID(purchase.ID).SetState("retryable").SetIssue("").Save(ctx); err != nil {
			t.Fatal(err)
		}
		view, err := f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, purchase.OrderID, 0)
		if err != nil || view.CanRetry {
			t.Fatal("claimed native attempt advertised retry", state, err)
		}
		if err = f.worker.Retry(ctx, f.base.auth.service, f.base.admin, purchase.OrderID, supply.RetryInput{Version: view.Version, RequestID: uuid.NewString()}); !errors.Is(err, supply.ErrConflict) {
			t.Fatal("claimed native attempt accepted retry", state, err)
		}
	}
	if count, err := client.SupplierAttempt.Query().Count(ctx); err != nil || count != 1 || native.posts != 1 || f.provider.calls.Load() != 0 {
		t.Fatal("blocked retry created an attempt or fallback", count, err)
	}
}

func TestSupplierFazerTerminalContradictionSurvivesCaseHold(t *testing.T) {
	f, native := nativeFazerSetup(t)
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	now := time.Unix(f.base.auth.clock.Load(), 0)
	serviceCase, err := client.ServiceCase.Create().SetRequestHash(strings.Repeat("c", 64)).SetOrderID(purchase.OrderID).SetActiveOrderID(purchase.OrderID).SetUserID(purchase.UserID).SetKind("dispute").SetPolicy(map[string]any{}).SetPreviousState(string(order.StateQueued)).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	native.status = "completed"
	nativeAdvance(f)
	if err = f.worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.State != "held" || row.Issue != "payment_or_case_review" || row.ProviderStatus != "completed" {
		t.Fatal("case hold did not retain authenticated terminal evidence", err)
	}
	native.status, native.fail = "failed", "Synthetic terminal contradiction"
	nativeAdvance(f)
	if err = f.worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err = client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.State != "held" || row.Issue != "terminal_state_changed" || row.ProviderStatus != "completed" {
		t.Fatal("case hold erased terminal contradiction", err)
	}
	if _, err = client.ServiceCase.UpdateOne(serviceCase).ClearActiveOrderID().SetState("closed").Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = client.Order.UpdateOneID(purchase.OrderID).SetState(order.StateQueued).Save(ctx); err != nil {
		t.Fatal(err)
	}
	native.status = "completed"
	reads := native.details
	nativeAdvance(f)
	if err = f.worker.Reconcile(ctx, purchase.ID); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("manual contradiction hold resumed automatically", err)
	}
	row, err = client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.Issue != "terminal_state_changed" || native.details != reads || native.posts != 1 || f.provider.calls.Load() != 0 {
		t.Fatal("contradiction hold did not remain sticky", err)
	}
}

func TestSupplierFazerRecipientMismatchCannotCompleteOrRetry(t *testing.T) {
	for _, recipient := range []any{"another-synthetic-player", nil} {
		name := "mismatched"
		if recipient == nil {
			name = "missing"
		}
		t.Run(name, func(t *testing.T) {
			f, native := nativeFazerSetup(t)
			purchase := selectedNative(t, f)
			ctx, client := t.Context(), f.base.auth.client
			if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
				t.Fatal(err)
			}
			native.status = "completed"
			native.orderOverride = map[string]any{"player_id": recipient}
			nativeAdvance(f)
			if err := f.worker.Reconcile(ctx, purchase.ID); err != nil {
				t.Fatal(err)
			}
			row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
			if err != nil || row.Issue != "identity_mismatch" || row.State == "completed" || row.Delivered != "" {
				t.Fatal("uncorrelated recipient became delivery", err)
			}
			view, err := f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, purchase.OrderID, 0)
			if err != nil || view.CanRetry {
				t.Fatal("recipient mismatch became retryable", err)
			}
			native.orderOverride = nil
			reads := native.details
			nativeAdvance(f)
			if err = f.worker.Dispatch(ctx, purchase.ID); !errors.Is(err, supply.ErrConflict) {
				t.Fatal("changed recipient silently released review", err)
			}
			if native.posts != 1 || native.details != reads || f.provider.calls.Load() != 0 {
				t.Fatal("recipient review caused new supplier activity")
			}
		})
	}
}

func TestSupplierFazerDiagnosticEnvelopeKeepsPOSTAndLatestGET(t *testing.T) {
	for _, status := range []int{0, 503} {
		name := "accepted POST"
		if status != 0 {
			name = "uncertain POST"
		}
		t.Run(name, func(t *testing.T) {
			f, native := nativeFazerSetup(t)
			purchase := selectedNative(t, f)
			ctx, client := t.Context(), f.base.auth.client
			native.HTTPError = status
			if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
				t.Fatal(err)
			}
			initial, err := client.SupplierAttempt.Get(ctx, purchase.AttemptID)
			if err != nil || initial.ErrorSecretID == "" {
				t.Fatal("POST diagnostic missing", err)
			}
			if status != 0 {
				native.HTTPError = 0
				nativeAdvance(f)
				if err = f.worker.Dispatch(ctx, purchase.ID); err != nil {
					t.Fatal(err)
				}
			}
			for _, observed := range []string{"processing", "completed"} {
				native.status = observed
				nativeAdvance(f)
				if err = f.worker.Reconcile(ctx, purchase.ID); err != nil {
					t.Fatal(err)
				}
			}
			entry, err := client.SupplierAttempt.Get(ctx, purchase.AttemptID)
			if err != nil || entry.ErrorSecretID != initial.ErrorSecretID || entry.ObservationSecretID != initial.ErrorSecretID {
				t.Fatal("GET replaced unique POST diagnostic scope", err)
			}
			if count, countErr := client.SecretBundle.Query().Where(secretbundle.PurposeEQ(secretbundle.PurposeSupplierError), secretbundle.ResourceIDEQ(entry.ID)).Count(ctx); countErr != nil || count != 1 {
				t.Fatal("diagnostic scope duplicated", count, countErr)
			}
			secret, err := client.SecretBundle.Get(ctx, entry.ErrorSecretID)
			wantVersion := 3
			if status != 0 {
				wantVersion = 4
			}
			if err != nil || secret.Version != wantVersion || strings.Contains(string(secret.EncryptedPayload), "synthetic-private-player") {
				t.Fatal("diagnostic ciphertext or revision invalid", err)
			}
			raw, err := f.keys.Open(secret.ID, vault.Scope{Purpose: "supplier_error", ResourceID: entry.ID, OwnerID: purchase.UserID}, vault.Envelope{KeyID: secret.KeyVersion, WrappedKey: secret.WrappedKey, Payload: secret.EncryptedPayload})
			if err != nil {
				t.Fatal(err)
			}
			defer clear(raw)
			var envelope struct {
				Version     int             `json:"version"`
				Creation    json.RawMessage `json:"creation"`
				Observation struct {
					Status     string            `json:"status"`
					Reference  string            `json:"idempotency_key"`
					PublicID   string            `json:"public_id"`
					Recipients map[string]string `json:"recipients"`
				} `json:"observation"`
			}
			if json.Unmarshal(raw, &envelope) != nil || envelope.Version != 1 || len(envelope.Creation) == 0 || envelope.Observation.Status != "completed" || envelope.Observation.Reference != purchase.AttemptID || envelope.Observation.PublicID != "ord-123" || envelope.Observation.Recipients["player_id"] != "synthetic-private-player" {
				t.Fatal("POST plus latest exact GET evidence incomplete")
			}
			if status != 0 && !strings.Contains(string(envelope.Creation), "private synthetic recipient failure") {
				t.Fatal("original POST failure diagnostic lost")
			}
			if status == 0 && !strings.Contains(string(envelope.Creation), "ord-123") {
				t.Fatal("original accepted POST receipt lost")
			}
			if _, err = f.worker.Diagnostics(ctx, f.base.auth.service, f.base.buyer, purchase.OrderID, purchase.AttemptID); !errors.Is(err, identity.ErrForbidden) {
				t.Fatal("customer revealed private diagnostics", err)
			}
		})
	}
}

func TestSupplierFazerRateLimitSurvivesWorkerReplacement(t *testing.T) {
	f, native := nativeFazerSetup(t)
	purchase := selectedNative(t, f)
	ctx, client := t.Context(), f.base.auth.client
	if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	native.readHTTPError, native.retryAfter = 429, "600"
	nativeAdvance(f)
	if err := f.worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	slot, err := client.SupplierReadSlot.Get(ctx, purchase.MerchantID)
	if err != nil || !slot.NextAt.Equal(time.Unix(f.base.auth.clock.Load(), 0).Add(10*time.Minute)) || native.details != 1 {
		t.Fatal("merchant cooldown not persisted", err)
	}
	restarted, err := supply.NewPurchaser(client, f.keys, []supply.PurchaseProvider{f.provider}, true, func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
	if err != nil {
		t.Fatal(err)
	}
	if err = restarted.AddNativeFazer(native, false); err != nil {
		t.Fatal(err)
	}
	native.readHTTPError = 0
	f.base.auth.clock.Add(599)
	if err = restarted.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	if native.details != 1 || native.posts != 1 {
		t.Fatal("replacement worker or paused buying bypassed cooldown")
	}
	f.base.auth.clock.Add(1)
	if err = restarted.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	if native.details != 2 || native.posts != 1 || f.provider.calls.Load() != 0 {
		t.Fatal("read-only recovery did not honor durable cooldown")
	}
}

func TestSupplierFazerGiftCardCannotBeSelectedForNewPurchase(t *testing.T) {
	f, native := nativeFazerSetupKind(t, fazercards.GiftCard)
	ctx, client := t.Context(), f.base.auth.client
	plan := prepareRoutingPlan(t, f)
	fundRoutingPlan(t, f)
	if err := f.worker.RoutePaid(ctx, plan.ID); err != nil {
		t.Fatal(err)
	}
	selected, err := client.SupplierRoutingPlan.Get(ctx, plan.ID)
	if err != nil || selected.SelectedPurchaseID == nil {
		t.Fatal("eligible Nexus route missing", err)
	}
	purchase, err := client.SupplierPurchase.Get(ctx, *selected.SelectedPurchaseID)
	if err != nil || purchase.ConnectionID != string(suppliers.NexusProduction) || !supply.SelectedRoutingMatches(selected, purchase) {
		t.Fatal("new code order selected disabled Fazer family", err)
	}
	if count, readErr := client.SupplierNativeAttempt.Query().Count(ctx); readErr != nil || count != 0 || native.posts != 0 || native.details != 0 || native.lists != 0 || f.provider.calls.Load() != 0 {
		t.Fatal("selection created a native request or contacted fulfillment", readErr)
	}
}

func TestSupplierFazerGiftCardCompletionRequiresQualifiedCodeEvidence(t *testing.T) {
	f, native := nativeFazerSetupKind(t, fazercards.GiftCard)
	// The normalized family is gift_card; giftcard is only the wire order type.
	// Both equivalent sources must use code delivery without top-up inputs.
	if f.definition.Identity.Delivery != "code" || len(f.definition.Fields) != 0 || f.snapshot.Identity.Delivery != "code" || len(f.snapshot.Fields) != 0 {
		t.Fatal("gift-card fixture retained a top-up recipient schema")
	}
	for _, candidate := range f.definition.Candidates {
		if candidate.Mapping.Identity.Delivery != "code" || len(candidate.Mapping.Inputs) != 0 || len(candidate.Mapping.Binding.Product.Offers) != 1 || len(candidate.Mapping.Binding.Product.Offers[0].Fields) != 0 {
			t.Fatal("gift-card comparison contains an incompatible recipient mapping")
		}
	}
	purchase := historicalFazerGiftCard(t, f, native)
	if purchase.Product == nil || purchase.Product.Source == nil || purchase.Product.Source.Family != string(fazercards.GiftCard) {
		t.Fatal("gift-card scenario selected a different source family")
	}
	ctx, client := t.Context(), f.base.auth.client
	native.status = "completed"
	// A generic example-shaped code field is intentionally not qualified
	// delivery evidence. Neither it nor the completed label may release codes.
	native.orderOverride = map[string]any{"codes": []string{"synthetic-unqualified-code"}}
	nativeAdvance(f)
	if err := f.worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.State != "held" || row.Issue != "delivery_evidence_review" || row.ProviderStatus != "completed" || row.DeliverySecretID != "" || row.Delivered != "" {
		t.Fatal("unqualified gift-card status became deliverable codes", err)
	}
	customerOrder, err := client.Order.Get(ctx, purchase.OrderID)
	if err != nil || customerOrder.State == order.StateCompleted {
		t.Fatal("gift-card review marked customer complete", err)
	}
	view, err := f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, purchase.OrderID, 0)
	if err != nil || view.CanRetry {
		t.Fatal("gift-card delivery review enabled retry", err)
	}
	if err = f.worker.Dispatch(ctx, purchase.ID); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("gift-card review repeated provider work", err)
	}
	if native.posts != 0 || native.details != 1 || native.lists != 0 || f.provider.calls.Load() != 0 {
		t.Fatal("historical gift-card review issued a POST, repeat or fallback")
	}
}
