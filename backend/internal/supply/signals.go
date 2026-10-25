package supply

import (
	"context"
	"encoding/json"

	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/suppliersignal"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// RecordStatusSignal authenticates the raw bytes on the selected connection,
// stores only a receipt and schedules GET reconciliation. It cannot settle a
// customer payment, claim a POST, complete delivery or disclose recipient data.
// Nexus interactive hints are reconciled through protected GET fallbacks.
// Deferred Vendoria interactive flows remain unavailable.
func (s *Purchaser) RecordStatusSignal(ctx context.Context, connection suppliers.Connection, raw []byte, signatures []string) error {
	provider := s.providers[connection]
	if provider == nil {
		return suppliers.ErrSignature
	}
	signal, err := provider.VerifyWebhook(raw, signatures)
	if err != nil {
		return err
	}
	if signal.Connection != connection {
		return suppliers.ErrSignature
	}
	if !signal.Recognized {
		return nil
	}
	if signal.Type != "statusChange" && (connection != suppliers.NexusSandbox && connection != suppliers.NexusProduction) {
		return ErrUnavailable
	}
	return s.transaction(ctx, func(tx *ent.Tx) error {
		exists, e := tx.SupplierSignal.Query().Where(suppliersignal.ConnectionIDEQ(string(connection)), suppliersignal.DigestEQ(signal.Digest)).Exist(ctx)
		if e != nil || exists {
			return e
		}
		query := tx.SupplierAttempt.Query().Where(supplierattempt.ConnectionIDEQ(string(connection)))
		if validID(signal.Reference) {
			query.Where(supplierattempt.IDEQ(signal.Reference))
		} else {
			query.Where(supplierattempt.ProviderIDEQ(signal.OrderID))
		}
		entry, e := query.Only(ctx)
		if ent.IsNotFound(e) && validID(signal.Reference) {
			legacy, oldErr := tx.SupplierPurchase.Query().Where(supplierpurchase.IDEQ(signal.Reference), supplierpurchase.ConnectionIDEQ(string(connection)), supplierpurchase.PostClaimedEQ(true)).Only(ctx)
			if oldErr != nil {
				return ErrConflict
			}
			entry, e = s.attempt(ctx, tx, legacy)
		}
		if e != nil {
			return e
		}
		row, e := tx.SupplierPurchase.Get(ctx, entry.PurchaseID)
		if e != nil {
			return e
		}
		if entry.State == "prepared" || entry.ProviderID != nil && *entry.ProviderID != signal.OrderID {
			return ErrConflict
		}
		if entry.ID == attemptID(row) && !row.PostClaimed {
			return ErrConflict
		}
		if e = s.purchaseConnection(ctx, tx, row, false); e != nil {
			return e
		}
		if signal.ErrorCode != "" && entry.ObservationSecretID == "" {
			secret, sealErr := s.seal(ctx, tx, entry.ID, row.UserID, "supplier_error", json.RawMessage(diagnosticJSON(signal.ErrorEvidence)), s.now().Add(30*24*time.Hour))
			if sealErr != nil {
				return sealErr
			}
			if _, e = tx.SupplierAttempt.UpdateOne(entry).SetObservationSecretID(secret).SetErrorCode(signal.ErrorCode).SetUpdatedAt(s.now()).Save(ctx); e != nil {
				return e
			}
		}
		if entry.ID != attemptID(row) {
			// A late historical signal fences the replacement until a GET has
			// proved the previous attempt still failed without delivery.
			if _, e = tx.SupplierAttempt.UpdateOne(entry).SetDisposition("checking_previous").SetUpdatedAt(s.now()).Save(ctx); e != nil {
				return e
			}
			if !needsManualReview(row.Issue) || row.Issue == "previous_attempt_pending" {
				if _, e = tx.SupplierPurchase.UpdateOne(row).SetState("held").SetIssue("previous_attempt_pending").AddVersion(1).SetUpdatedAt(s.now()).Save(ctx); e != nil {
					return e
				}
			}
		} else if row.State == "retryable" || row.State == "failed" {
			if _, e = tx.SupplierAttempt.UpdateOne(entry).SetDisposition("unknown").SetUpdatedAt(s.now()).Save(ctx); e != nil {
				return e
			}
			if _, e = tx.SupplierPurchase.UpdateOne(row).SetState("unresolved").SetIssue("status_check_pending").AddVersion(1).SetUpdatedAt(s.now()).Save(ctx); e != nil {
				return e
			}
		}
		// The signed callback is still only a hint; a reference-only match never
		// binds an unknown provider ID without an authoritative matching order read.
		_, e = tx.SupplierSignal.Create().SetConnectionID(string(connection)).SetDigest(signal.Digest).SetPurchaseID(row.ID).SetProviderID(signal.OrderID).SetSignalType(signal.Type).SetCreatedAt(s.now()).Save(ctx)
		if e != nil {
			return e
		}
		payload, e := json.Marshal(map[string]string{"purchase_id": row.ID, "attempt_id": entry.ID, "provider_id": signal.OrderID})
		if e != nil {
			return e
		}
		_, e = jobs.EnqueueEntTx(ctx, tx, "supplier.reconcile", "supplier-signal:"+string(connection)+":"+signal.Digest, payload)
		return e
	})
}

// ReconcileHandler cannot issue a create POST, even for a forged queue payload.
func (s *Purchaser) ReconcileHandler() jobs.Handler {
	return func(ctx context.Context, job jobs.Job) error {
		var input struct {
			ID         string `json:"purchase_id"`
			AttemptID  string `json:"attempt_id"`
			ProviderID string `json:"provider_id"`
		}
		if json.Unmarshal(job.Payload, &input) != nil || !validID(input.ID) {
			return ErrInvalid
		}
		return s.reconcileSignal(ctx, input.ID, input.AttemptID, input.ProviderID)
	}
}
