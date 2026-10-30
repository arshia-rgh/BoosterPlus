package supply

import (
	"context"
	"encoding/json"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/secretbundle"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

type fazerRequest struct {
	Version  int                         `json:"version"`
	Expected fazercards.OrderExpectation `json:"expected"`
	Path     string                      `json:"path"`
	Body     json.RawMessage             `json:"body"`
	Digest   string                      `json:"digest"`
}

func (s *Purchaser) saveFazerRequest(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase, input suppliers.PurchaseRequest, cost suppliers.Decimal) (fazercards.PreparedCreate, error) {
	expected, err := fazercards.Expectation(row.MerchantID, *row.Product, input, cost)
	if err != nil {
		return fazercards.PreparedCreate{}, err
	}
	defer clear(expected.Recipients)
	prepared, err := fazercards.BuildCreateRequest(expected)
	if err != nil {
		return fazercards.PreparedCreate{}, err
	}
	value := fazerRequest{Version: 1, Expected: expected, Path: prepared.RequestPath(), Body: prepared.RequestBody(), Digest: prepared.Digest()}
	defer clear(value.Body)
	secret, err := s.seal(ctx, tx, attemptID(row), row.UserID, "supplier_request", value, s.now().Add(30*24*time.Hour))
	if err != nil {
		return fazercards.PreparedCreate{}, err
	}
	_, err = tx.SupplierNativeAttempt.Create().SetID(attemptID(row)).SetPurchaseID(row.ID).SetMerchantID(row.MerchantID).SetRequestSecretID(secret).SetRequestDigest(value.Digest).SetReplayAllowed(false).SetCreatedAt(s.now()).SetUpdatedAt(s.now()).Save(ctx)
	return prepared, err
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
	if suppliers.DecodeEvidenceJSON(raw, &value) != nil || value.Version != 1 {
		return nil, fazerRequest{}, ErrInvalid
	}
	prepared, err := fazercards.BuildCreateRequest(value.Expected)
	if err != nil || prepared.Digest() != entry.RequestDigest || value.Digest != entry.RequestDigest || value.Path != prepared.RequestPath() || string(value.Body) != string(prepared.RequestBody()) {
		return nil, fazerRequest{}, ErrConflict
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
	return entry, value, nil
}

func fazerCheckedCost(cost suppliers.Decimal, row *ent.SupplierPurchase) bool {
	now := time.Now()
	observation := suppliers.Observation{CandidateID: row.ID, Revision: 1, State: suppliers.ObservationAvailable, TotalCost: cost, Quantity: suppliers.Decimal(row.Quantity), ObservedAt: now, ExpiresAt: now.Add(time.Minute)}
	return suppliers.CheckSelectedOffer(observation, row.ID, 1, suppliers.Decimal(row.Quantity), suppliers.Decimal(row.MaximumCost), row.AmountMinor, now) == nil
}
