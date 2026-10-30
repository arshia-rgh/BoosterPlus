package supply

import (
	"context"
	"encoding/json"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func attemptID(row *ent.SupplierPurchase) string {
	if row.AttemptID != "" {
		return row.AttemptID
	}
	return row.ID
}

func retryDisposition(value string) bool { return value == "retry_balance" || value == "retry" }

// Old claimed rows remain unknown until authoritative evidence is obtained.
func (s *Purchaser) attempt(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase) (*ent.SupplierAttempt, error) {
	entry, err := tx.SupplierAttempt.Get(ctx, attemptID(row))
	if ent.IsNotFound(err) && attemptID(row) == row.ID {
		return tx.SupplierAttempt.Create().SetID(row.ID).SetPurchaseID(row.ID).SetConnectionID(row.ConnectionID).SetNumber(1).SetState(row.State).SetNillableProviderID(row.ProviderID).SetCreatedAt(row.CreatedAt).SetUpdatedAt(s.now()).Save(ctx)
	}
	if err == nil && (entry.PurchaseID != row.ID || entry.ConnectionID != row.ConnectionID) {
		return nil, ErrConflict
	}
	return entry, err
}

func (s *Purchaser) recordRejection(ctx context.Context, id, lease string, failure *suppliers.CreateFailure) error {
	raw := failure.Diagnostic()
	defer clear(raw)
	return s.transaction(ctx, func(tx *ent.Tx) error {
		row, err := tx.SupplierPurchase.Get(ctx, id)
		if err != nil {
			return err
		}
		if !row.PostClaimed || row.LeaseOwner != lease {
			return ErrConflict
		}
		entry, err := s.attempt(ctx, tx, row)
		if err != nil {
			return err
		}
		secret, err := s.seal(ctx, tx, entry.ID, row.UserID, "supplier_error", json.RawMessage(diagnosticJSON(raw)), s.now().Add(30*24*time.Hour))
		if err != nil {
			return err
		}
		disposition := suppliers.FailureDisposition(failure.Code, failure.Status, false)
		_, err = tx.SupplierAttempt.UpdateOne(entry).SetState("rejected").SetErrorCode(failure.Code).SetHTTPStatus(failure.Status).SetErrorSecretID(secret).SetDisposition(disposition).SetUpdatedAt(s.now()).Save(ctx)
		if err != nil {
			return err
		}
		// A confirmed rejection is recorded for staff. It is never retried,
		// replaced or reported to the customer as a failure automatically.
		state, issue := "unresolved", "create_uncertain"
		if disposition == "terminal" || retryDisposition(disposition) {
			state, issue = "failed", ""
		}
		if needsManualReview(row.Issue) {
			state, issue = "held", row.Issue
		}
		if err = paymentEvidence(ctx, tx, row, true); err != nil {
			state, issue = "held", "payment_or_case_review"
		}
		if needsManualReview(row.Issue) {
			state, issue = "held", row.Issue
		}
		_, err = tx.SupplierPurchase.UpdateOne(row).SetState(state).SetIssue(issue).SetLeaseOwner("").ClearLeaseUntil().SetNextCheck(s.now().Add(time.Minute)).AddVersion(1).SetUpdatedAt(s.now()).Save(ctx)
		if err != nil {
			return err
		}
		if err = s.projectDelivery(ctx, tx, row, state, issue); err != nil {
			return err
		}
		return audit(ctx, tx, "", id, "purchase_response_recorded", row.Version+1, s.now())
	})
}

// Diagnostic normalization never makes an otherwise retained rejection exceed
// the vault limit, even if JSON escaping or secret redaction expanded its body.
func diagnosticJSON(raw []byte) []byte {
	if len(raw) <= 192<<10 && json.Valid(raw) {
		return raw
	}
	excerpt := raw
	truncated := len(excerpt) > 32<<10
	if truncated {
		excerpt = excerpt[:32<<10]
	}
	value, err := json.Marshal(struct {
		Response  string `json:"response"`
		Truncated bool   `json:"truncated"`
		Bytes     int    `json:"response_bytes"`
	}{string(excerpt), truncated, len(raw)})
	if err != nil {
		return []byte(`{"response_unavailable":true}`)
	}
	return value
}

// Preserve the original POST error separately from authoritative order error.
func (s *Purchaser) observeAttempt(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase, result suppliers.Order) (string, error) {
	entry, err := s.attempt(ctx, tx, row)
	if err != nil {
		return "", err
	}
	update := tx.SupplierAttempt.UpdateOne(entry).SetState(result.Status).SetProviderID(result.ID).SetUpdatedAt(s.now())
	disposition := "unknown"
	zeroDelivery := len(result.Keys) == 0
	if result.Delivered != nil {
		amount, e := result.Delivered.Rational()
		zeroDelivery = zeroDelivery && e == nil && amount.Sign() == 0
	}
	if (row.ConnectionID == string(suppliers.NexusProduction) || row.ConnectionID == string(suppliers.NexusSandbox)) && result.Status == "failed" && zeroDelivery {
		code := result.Reason
		if code == "" {
			code = entry.ErrorCode
		}
		disposition = suppliers.FailureDisposition(code, 0, true)
	}
	update.SetDisposition(disposition)
	if result.Reason != "" {
		update.SetErrorCode(result.Reason)
	}
	if len(result.ErrorEvidence) > 0 && entry.ObservationSecretID == "" {
		secret, e := s.seal(ctx, tx, entry.ID, row.UserID, "supplier_error", json.RawMessage(diagnosticJSON(result.ErrorEvidence)), s.now().Add(30*24*time.Hour))
		if e != nil {
			return "", e
		}
		update.SetObservationSecretID(secret)
	}
	_, err = update.Save(ctx)
	return disposition, err
}
