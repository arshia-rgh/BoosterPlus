package supply

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/secretbundle"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

type fazerRequest struct {
	Version        int                         `json:"version"`
	Expected       fazercards.OrderExpectation `json:"expected"`
	Path           string                      `json:"path"`
	Body           json.RawMessage             `json:"body"`
	Digest         string                      `json:"digest"`
	FingerprintKey []byte                      `json:"fingerprint_key,omitempty"`
}

func (v fazerRequest) String() string   { return "FazerCards stored purchase (private)" }
func (v fazerRequest) GoString() string { return v.String() }

// The native digest includes guessable recipient identifiers. Only encrypted
// evidence may hold it directly. A private per-attempt key protects the durable
// database fingerprint and follows the envelope through vault key rotation.
func (v fazerRequest) storageDigest(id string) (string, error) {
	switch v.Version {
	case 1:
		// Historical evidence stays readable; its existing unkeyed database
		// fingerprint is not retroactively repaired or granted replay authority.
		if len(v.FingerprintKey) != 0 {
			return "", ErrInvalid
		}
		return v.Digest, nil
	case 2:
		if len(v.FingerprintKey) != sha256.Size {
			return "", ErrInvalid
		}
		binding, err := json.Marshal([]string{"playora-fazercards-storage-v2", id, v.Expected.AccountPin, v.Digest})
		if err != nil {
			return "", ErrInvalid
		}
		defer clear(binding)
		mac := hmac.New(sha256.New, v.FingerprintKey)
		_, _ = mac.Write(binding)
		return hex.EncodeToString(mac.Sum(nil)), nil
	default:
		return "", ErrInvalid
	}
}

func (v fazerRequest) verifyStorage(id, storedDigest string) error {
	digest, err := v.storageDigest(id)
	if err != nil {
		return err
	}
	prepared, err := fazercards.BuildCreateRequest(v.Expected)
	if err != nil || prepared.Digest() != v.Digest || !hmac.Equal([]byte(digest), []byte(storedDigest)) || v.Path != prepared.RequestPath() || string(v.Body) != string(prepared.RequestBody()) {
		return ErrConflict
	}
	return nil
}

func (s *Purchaser) saveFazerRequest(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase, input suppliers.PurchaseRequest, cost suppliers.Decimal) (fazercards.PreparedCreate, string, error) {
	expected, err := fazercards.Expectation(row.MerchantID, *row.Product, input, cost)
	if err != nil {
		return fazercards.PreparedCreate{}, "", err
	}
	defer clear(expected.Recipients)
	prepared, err := fazercards.BuildCreateRequest(expected)
	if err != nil {
		return fazercards.PreparedCreate{}, "", err
	}
	value := fazerRequest{Version: 2, Expected: expected, Path: prepared.RequestPath(), Body: prepared.RequestBody(), Digest: prepared.Digest(), FingerprintKey: make([]byte, sha256.Size)}
	defer clear(value.Body)
	defer clear(value.FingerprintKey)
	if _, err = rand.Read(value.FingerprintKey); err != nil {
		return fazercards.PreparedCreate{}, "", err
	}
	digest, err := value.storageDigest(attemptID(row))
	if err != nil {
		return fazercards.PreparedCreate{}, "", err
	}
	secret, err := s.seal(ctx, tx, attemptID(row), row.UserID, "supplier_request", value, s.now().Add(30*24*time.Hour))
	if err != nil {
		return fazercards.PreparedCreate{}, "", err
	}
	_, err = tx.SupplierNativeAttempt.Create().SetID(attemptID(row)).SetPurchaseID(row.ID).SetMerchantID(row.MerchantID).SetRequestSecretID(secret).SetRequestDigest(digest).SetReplayAllowed(false).SetCreatedAt(s.now()).SetUpdatedAt(s.now()).Save(ctx)
	return prepared, digest, err
}

func (s *Purchaser) loadFazerRequest(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase) (*ent.SupplierNativeAttempt, fazerRequest, error) {
	entry, err := tx.SupplierNativeAttempt.Get(ctx, attemptID(row))
	if err != nil {
		return nil, fazerRequest{}, err
	}
	if entry.PurchaseID != row.ID || entry.MerchantID != row.MerchantID || row.ConnectionID != string(suppliers.FazerProduction) {
		return nil, fazerRequest{}, ErrConflict
	}
	secret, err := tx.SecretBundle.Get(ctx, entry.RequestSecretID)
	if err != nil {
		return nil, fazerRequest{}, err
	}
	if secret.Purpose != secretbundle.PurposeSupplierRequest || secret.ResourceID != entry.ID || secret.OwnerID != row.UserID || secret.State != secretbundle.StateActive || secret.CipherOwnerID != "" || !secret.ExpiresAt.After(s.now()) {
		return nil, fazerRequest{}, ErrUnavailable
	}
	raw, err := s.keys.Open(secret.ID, vault.Scope{Purpose: "supplier_request", ResourceID: entry.ID, OwnerID: row.UserID}, vault.Envelope{KeyID: secret.KeyVersion, WrappedKey: secret.WrappedKey, Payload: secret.EncryptedPayload})
	if err != nil {
		return nil, fazerRequest{}, err
	}
	defer clear(raw)
	var value fazerRequest
	if suppliers.DecodeEvidenceJSON(raw, &value) != nil {
		clear(value.FingerprintKey)
		return nil, fazerRequest{}, ErrInvalid
	}
	defer clear(value.FingerprintKey)
	if err = value.verifyStorage(entry.ID, entry.RequestDigest); err != nil {
		return nil, fazerRequest{}, err
	}
	input, err := request(row)
	if err != nil {
		return nil, fazerRequest{}, err
	}
	input.Values = value.Expected.Recipients
	expected, err := fazercards.Expectation(row.MerchantID, *row.Product, input, value.Expected.ExpectedCost)
	if err != nil || !routingEqual(expected, value.Expected) {
		return nil, fazerRequest{}, ErrConflict
	}
	if !fazerCheckedCost(value.Expected.ExpectedCost, row) {
		return nil, fazerRequest{}, ErrConflict
	}
	// Callers need the native request for correlation, never its storage key.
	value.FingerprintKey = nil
	return entry, value, nil
}

func fazerCheckedCost(cost suppliers.Decimal, row *ent.SupplierPurchase) bool {
	now := time.Now()
	observation := suppliers.Observation{CandidateID: row.ID, Revision: 1, State: suppliers.ObservationAvailable, TotalCost: cost, Quantity: suppliers.Decimal(row.Quantity), ObservedAt: now, ExpiresAt: now.Add(time.Minute)}
	return suppliers.CheckSelectedOffer(observation, row.ID, 1, suppliers.Decimal(row.Quantity), suppliers.Decimal(row.MaximumCost), row.AmountMinor, now) == nil
}
