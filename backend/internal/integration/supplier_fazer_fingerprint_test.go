//go:build integration

package integration

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

type storedFazerFingerprint struct {
	Version        int                         `json:"version"`
	Expected       fazercards.OrderExpectation `json:"expected"`
	Path           string                      `json:"path"`
	Body           json.RawMessage             `json:"body"`
	Digest         string                      `json:"digest"`
	FingerprintKey []byte                      `json:"fingerprint_key,omitempty"`
}

func readFazerFingerprint(t *testing.T, f *routingPrepareFixture, purchase *ent.SupplierPurchase) (*ent.SupplierNativeAttempt, *ent.SecretBundle, storedFazerFingerprint) {
	t.Helper()
	entry, err := f.base.auth.client.SupplierNativeAttempt.Get(t.Context(), purchase.AttemptID)
	if err != nil {
		t.Fatal(err)
	}
	secret, err := f.base.auth.client.SecretBundle.Get(t.Context(), entry.RequestSecretID)
	if err != nil {
		t.Fatal(err)
	}
	raw, err := f.keys.Open(secret.ID, vault.Scope{Purpose: "supplier_request", ResourceID: entry.ID, OwnerID: purchase.UserID}, vault.Envelope{KeyID: secret.KeyVersion, WrappedKey: secret.WrappedKey, Payload: secret.EncryptedPayload})
	if err != nil {
		t.Fatal(err)
	}
	defer clear(raw)
	var value storedFazerFingerprint
	if err = json.Unmarshal(raw, &value); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		clear(value.Body)
		clear(value.FingerprintKey)
		clear(value.Expected.Recipients)
	})
	return entry, secret, value
}

// Only this isolated fixture can replace immutable request evidence. It lets
// the real worker prove that legacy encodings load and tampered evidence fails.
func replaceFazerFingerprint(t *testing.T, f *routingPrepareFixture, purchase *ent.SupplierPurchase, secret *ent.SecretBundle, value storedFazerFingerprint) {
	t.Helper()
	raw, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	defer clear(raw)
	envelope, err := f.keys.Seal(secret.ID, vault.Scope{Purpose: "supplier_request", ResourceID: purchase.AttemptID, OwnerID: purchase.UserID}, raw)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.base.auth.client.SecretBundle.UpdateOne(secret).SetKeyVersion(envelope.KeyID).SetWrappedKey(envelope.WrappedKey).SetEncryptedPayload(envelope.Payload).Save(t.Context()); err != nil {
		t.Fatal(err)
	}
}

func TestSupplierFazerProtectedFingerprintAndLegacyReconciliation(t *testing.T) {
	for _, mode := range []string{"v2 vault rotation", "v1 historical evidence"} {
		t.Run(mode, func(t *testing.T) {
			f, native := nativeFazerSetup(t)
			purchase := selectedNative(t, f)
			ctx, client := t.Context(), f.base.auth.client
			if err := f.worker.Dispatch(ctx, purchase.ID); err != nil {
				t.Fatal(err)
			}
			entry, secret, value := readFazerFingerprint(t, f, purchase)
			if value.Version != 2 || len(value.FingerprintKey) != 32 || len(entry.RequestDigest) != 64 || entry.RequestDigest == value.Digest || entry.ReplayAllowed || native.posts != 1 {
				t.Fatal("new attempt lacks private storage fingerprint or single-send fence")
			}
			prepared, err := fazercards.BuildCreateRequest(value.Expected)
			if err != nil || prepared.Digest() != value.Digest || prepared.IdempotencyKey() != native.firstKey || string(value.Body) != native.firstBody || prepared.RequestPath() != value.Path {
				t.Fatal("protection changed the native request", err)
			}
			view, err := f.worker.StaffPurchase(ctx, f.base.auth.service, f.base.admin, purchase.OrderID, 0)
			if err != nil {
				t.Fatal(err)
			}
			projected, err := json.Marshal(view)
			if err != nil {
				t.Fatal(err)
			}
			for _, private := range []string{value.Digest, base64.StdEncoding.EncodeToString(value.FingerprintKey), value.Expected.Recipients["player_id"]} {
				if private == "" || bytes.Contains(projected, []byte(private)) || bytes.Contains(secret.EncryptedPayload, []byte(private)) {
					t.Fatal("private request material exposed outside encrypted evidence")
				}
			}
			if mode == "v1 historical evidence" {
				value.Version, value.FingerprintKey = 1, nil
				replaceFazerFingerprint(t, f, purchase, secret, value)
				if _, err = client.ExecContext(ctx, "UPDATE supplier_native_attempts SET request_digest=? WHERE id=?", value.Digest, entry.ID); err != nil {
					t.Fatal(err)
				}
			} else {
				rotating, e := vault.NewKeyring("next", map[string][]byte{"fixture": bytes.Repeat([]byte("k"), 32), "next": bytes.Repeat([]byte("n"), 32)})
				if e != nil {
					t.Fatal(e)
				}
				attempt, e := client.SupplierAttempt.Get(ctx, purchase.AttemptID)
				if e != nil || attempt.ErrorSecretID == "" {
					t.Fatal("creation diagnostic missing before rotation", e)
				}
				diagnostic, e := client.SecretBundle.Get(ctx, attempt.ErrorSecretID)
				if e != nil {
					t.Fatal(e)
				}
				// Reconciliation updates the saved creation diagnostic as well as
				// reading the request. Rotate both before retiring their old key.
				for _, saved := range []*ent.SecretBundle{secret, diagnostic} {
					rotated, rewrapErr := rotating.Rewrap(saved.ID, vault.Scope{Purpose: string(saved.Purpose), ResourceID: saved.ResourceID, OwnerID: saved.OwnerID}, vault.Envelope{KeyID: saved.KeyVersion, WrappedKey: saved.WrappedKey, Payload: saved.EncryptedPayload})
					if rewrapErr != nil || !bytes.Equal(rotated.Payload, saved.EncryptedPayload) {
						t.Fatal("rewrap failed or changed encrypted request evidence", rewrapErr)
					}
					if _, e = client.SecretBundle.UpdateOne(saved).SetKeyVersion(rotated.KeyID).SetWrappedKey(rotated.WrappedKey).Save(ctx); e != nil {
						t.Fatal(e)
					}
				}
				unchanged, e := client.SupplierNativeAttempt.Get(ctx, entry.ID)
				if e != nil || unchanged.RequestDigest != entry.RequestDigest {
					t.Fatal("vault rotation changed the request fingerprint", e)
				}
				// The request's old wrapping key is unavailable to the restarted
				// worker. Its private fingerprint key survives envelope rewrap.
				f.keys, e = vault.NewKeyring("next", map[string][]byte{"next": bytes.Repeat([]byte("n"), 32)})
				if e != nil {
					t.Fatal(e)
				}
				f.worker, e = supply.NewPurchaser(client, f.keys, []supply.PurchaseProvider{f.provider}, true, func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) })
				if e != nil {
					t.Fatal(e)
				}
				if e = f.worker.AddNativeFazer(native, false); e != nil {
					t.Fatal(e)
				}
			}
			native.status = "completed"
			nativeAdvance(f)
			if err = f.worker.Reconcile(ctx, purchase.ID); err != nil {
				t.Fatal(err)
			}
			row, err := client.SupplierPurchase.Get(ctx, purchase.ID)
			if err != nil || row.State != "completed" || native.posts != 1 || native.details != 1 {
				t.Fatal("saved request could not reconcile without another POST", err)
			}
			if err = f.worker.Dispatch(ctx, purchase.ID); err != nil && !errors.Is(err, supply.ErrConflict) {
				t.Fatal(err)
			}
			if native.posts != 1 {
				t.Fatal("read compatibility enabled replay")
			}
		})
	}
}

func TestSupplierFazerFingerprintTamperingBlocksFinalDispatch(t *testing.T) {
	f, native := nativeFazerSetup(t)
	purchase := selectedNative(t, f)
	native.afterAccount = func() {
		if _, err := f.base.auth.client.ExecContext(t.Context(), "UPDATE supplier_native_attempts SET request_digest=? WHERE id=?", strings.Repeat("0", 64), purchase.AttemptID); err != nil {
			t.Error(err)
		}
	}
	if err := f.worker.Dispatch(t.Context(), purchase.ID); !errors.Is(err, supply.ErrConflict) {
		t.Fatal("tampered storage fingerprint was not refused", err)
	}
	row, err := f.base.auth.client.SupplierPurchase.Get(t.Context(), purchase.ID)
	if err != nil || !row.PostClaimed || row.CreateClaimedAt == nil || native.posts != 0 || native.charges != 0 {
		t.Fatal("tampering sent a request or removed the durable fence", err)
	}
	native.afterAccount = nil
	nativeAdvance(f)
	tolerated(t, f.worker.Dispatch(t.Context(), purchase.ID))
	if native.posts != 0 {
		t.Fatal("tampering caused a replacement submission")
	}
}

func TestSupplierFazerFingerprintKeyTamperingBlocksReconciliation(t *testing.T) {
	f, native := nativeFazerSetup(t)
	purchase := selectedNative(t, f)
	if err := f.worker.Dispatch(t.Context(), purchase.ID); err != nil {
		t.Fatal(err)
	}
	_, secret, value := readFazerFingerprint(t, f, purchase)
	value.FingerprintKey[0]++
	replaceFazerFingerprint(t, f, purchase, secret, value)
	native.status = "completed"
	nativeAdvance(f)
	if err := f.worker.Reconcile(t.Context(), purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err := f.base.auth.client.SupplierPurchase.Get(t.Context(), purchase.ID)
	if err != nil || row.State != "unresolved" || row.Issue != "request_evidence_review" || native.details != 0 || native.posts != 1 {
		t.Fatal("changed private key granted provider correlation", err)
	}
}
