package supply

import (
	"context"
	"encoding/json"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/secretbundle"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

// The vault has one purpose/resource/owner scope. Preserve a prior POST response
// and replace the latest authoritative observation inside that same envelope.
func (s *Purchaser) fazerDiagnostic(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase, entry *ent.SupplierAttempt, observation any) (string, error) {
	value := struct {
		Version     int             `json:"version"`
		Creation    json.RawMessage `json:"creation,omitempty"`
		Observation any             `json:"observation"`
	}{Version: 1, Observation: observation}
	secretID := entry.ObservationSecretID
	if secretID == "" {
		secretID = entry.ErrorSecretID
	}
	if secretID == "" {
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
	if entry.ObservationSecretID != "" {
		var saved struct {
			Version  int             `json:"version"`
			Creation json.RawMessage `json:"creation"`
		}
		if json.Unmarshal(previous, &saved) != nil || saved.Version != 1 {
			return "", ErrUnavailable
		}
		value.Creation = saved.Creation
	} else {
		value.Creation = previous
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
