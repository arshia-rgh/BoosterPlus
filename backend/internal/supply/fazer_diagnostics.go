package supply

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/secretbundle"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

type fazerDispatchEvidence struct {
	Claim    int             `json:"claim"`
	At       time.Time       `json:"received_at"`
	Response json.RawMessage `json:"response"`
}

type fazerDiagnosticEnvelope struct {
	Version     int                     `json:"version"`
	Creation    json.RawMessage         `json:"creation,omitempty"`
	Dispatches  []fazerDispatchEvidence `json:"dispatches,omitempty"`
	Observation json.RawMessage         `json:"observation,omitempty"`
}

func boundedFazerReceipt(raw []byte) json.RawMessage {
	if len(raw) <= 32<<10 && json.Valid(raw) {
		return append(json.RawMessage(nil), raw...)
	}
	sum := sha256.Sum256(raw)
	value, err := json.Marshal(struct {
		Truncated bool   `json:"truncated"`
		Bytes     int    `json:"response_bytes"`
		SHA256    string `json:"sha256"`
		Excerpt   string `json:"excerpt"`
	}{true, len(raw), hex.EncodeToString(sum[:]), string(raw[:min(len(raw), 4096)])})
	if err != nil {
		return json.RawMessage(`{"response_unavailable":true}`)
	}
	return value
}

// One encrypted scope retains the creation response (plus any historical
// recovery receipts) and the latest GET. Receipts never grant delivery/spending.
func (s *Purchaser) fazerDiagnostic(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase, entry *ent.SupplierAttempt, observation any) (string, error) {
	raw, err := json.Marshal(observation)
	if err != nil {
		return "", err
	}
	defer clear(raw)
	return s.updateFazerDiagnostic(ctx, tx, row, entry, func(value *fazerDiagnosticEnvelope) error { value.Observation = raw; return nil })
}

// fazerDiagnosticClaims bounds retained creation receipts. New obligations
// record only claim 0; historical envelopes may hold up to three retired
// same-key recovery receipts and remain readable.
const fazerDiagnosticClaims = 3

func (s *Purchaser) fazerDispatchDiagnostic(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase, entry *ent.SupplierAttempt, claim int, raw []byte) (string, error) {
	if claim < 0 || claim > fazerDiagnosticClaims {
		return "", ErrInvalid
	}
	return s.updateFazerDiagnostic(ctx, tx, row, entry, func(value *fazerDiagnosticEnvelope) error {
		for _, saved := range value.Dispatches {
			if saved.Claim == claim {
				return nil
			}
		}
		if len(value.Dispatches) >= fazerDiagnosticClaims+1 {
			return ErrConflict
		}
		receipt := boundedFazerReceipt(raw)
		if len(value.Creation) == 0 {
			value.Creation = receipt
		}
		value.Dispatches = append(value.Dispatches, fazerDispatchEvidence{Claim: claim, At: s.now(), Response: receipt})
		return nil
	})
}

func (s *Purchaser) updateFazerDiagnostic(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase, entry *ent.SupplierAttempt, change func(*fazerDiagnosticEnvelope) error) (string, error) {
	value := fazerDiagnosticEnvelope{Version: 1}
	secretID := entry.ObservationSecretID
	if secretID == "" {
		secretID = entry.ErrorSecretID
	}
	if secretID == "" {
		if err := change(&value); err != nil {
			return "", err
		}
		return s.seal(ctx, tx, entry.ID, row.UserID, "supplier_error", value, s.now().Add(30*24*time.Hour))
	}
	secret, err := tx.SecretBundle.Get(ctx, secretID)
	if err != nil {
		return "", err
	}
	if secret.Purpose != secretbundle.PurposeSupplierError || secret.ResourceID != entry.ID || secret.OwnerID != row.UserID || secret.CipherOwnerID != "" || secret.State != secretbundle.StateActive || !secret.ExpiresAt.After(s.now()) {
		return "", ErrUnavailable
	}
	scope := vault.Scope{Purpose: "supplier_error", ResourceID: entry.ID, OwnerID: row.UserID}
	previous, err := s.keys.Open(secret.ID, scope, vault.Envelope{KeyID: secret.KeyVersion, WrappedKey: secret.WrappedKey, Payload: secret.EncryptedPayload})
	if err != nil {
		return "", err
	}
	defer clear(previous)
	if !json.Valid(previous) {
		return "", ErrUnavailable
	}
	var saved fazerDiagnosticEnvelope
	if json.Unmarshal(previous, &saved) != nil {
		return "", ErrUnavailable
	}
	switch {
	case saved.Version == 1:
		value = saved
	case entry.ObservationSecretID == "" && saved.Version == 0:
		value.Creation = boundedFazerReceipt(previous)
	default:
		return "", ErrUnavailable
	}
	if len(value.Dispatches) > fazerDiagnosticClaims+1 {
		return "", ErrUnavailable
	}
	if err = change(&value); err != nil {
		return "", err
	}
	combined, err := json.Marshal(value)
	if err != nil {
		return "", err
	}
	defer clear(combined)
	envelope, err := s.keys.Seal(secret.ID, scope, combined)
	if err != nil {
		return "", err
	}
	_, err = tx.SecretBundle.UpdateOne(secret).SetKeyVersion(envelope.KeyID).SetWrappedKey(envelope.WrappedKey).SetEncryptedPayload(envelope.Payload).AddVersion(1).SetUpdatedAt(s.now()).Save(ctx)
	return secret.ID, err
}
