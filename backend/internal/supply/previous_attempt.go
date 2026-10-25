package supply

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// reconcileSignal binds queued reads to the original attempt. A late callback
// for an earlier attempt cannot be applied to or complete its replacement.
func (s *Purchaser) reconcileSignal(ctx context.Context, purchaseID, reference, providerID string) error {
	if reference == "" {
		return s.Reconcile(ctx, purchaseID)
	}
	if !validID(reference) || !validID(purchaseID) {
		return ErrInvalid
	}
	var row *ent.SupplierPurchase
	var entry *ent.SupplierAttempt
	err := s.transaction(ctx, func(tx *ent.Tx) error {
		var e error
		row, e = tx.SupplierPurchase.Get(ctx, purchaseID)
		if e != nil {
			return e
		}
		entry, e = tx.SupplierAttempt.Get(ctx, reference)
		if e != nil {
			return e
		}
		if entry.PurchaseID != row.ID || entry.ConnectionID != row.ConnectionID {
			return ErrConflict
		}
		return s.purchaseConnection(ctx, tx, row, false)
	})
	if err != nil {
		return err
	}
	if attemptID(row) == reference {
		return s.reconcile(ctx, purchaseID, reference)
	}
	if !providerIDValid(providerID) {
		return ErrConflict
	}
	if entry.ProviderID != nil && *entry.ProviderID != providerID {
		return s.holdPrevious(ctx, row.ID)
	}
	provider := s.providers[suppliers.Connection(row.ConnectionID)]
	result, err := provider.GetOrder(ctx, providerID)
	if err != nil {
		return s.holdPrevious(ctx, row.ID)
	}
	input, err := request(row)
	if err != nil {
		return err
	}
	input.Reference = reference
	safe := suppliers.Matches(result, input) && result.ID == providerID && result.Status == "failed" && len(result.Keys) == 0
	if result.Delivered != nil {
		amount, e := result.Delivered.Rational()
		safe = safe && e == nil && amount.Sign() == 0
	}
	// A historical failure changing to an uncertain failure also needs review.
	safe = safe && retryDisposition(suppliers.FailureDisposition(result.Reason, 0, true))
	if !safe {
		return s.holdPrevious(ctx, row.ID)
	}
	return s.transaction(ctx, func(tx *ent.Tx) error {
		current, e := tx.SupplierPurchase.Get(ctx, row.ID)
		if e != nil {
			return e
		}
		if attemptID(current) == reference {
			return ErrConflict
		}
		copyRow := *current
		copyRow.AttemptID = reference
		_, e = s.observeAttempt(ctx, tx, &copyRow, result)
		if e != nil {
			return e
		}
		pending, e := tx.SupplierAttempt.Query().Where(supplierattempt.PurchaseIDEQ(row.ID), supplierattempt.DispositionEQ("checking_previous")).Exist(ctx)
		if e != nil {
			return e
		}
		if current.Issue == "previous_attempt_pending" && !pending {
			state := "checking"
			if current.PostClaimed {
				state = "unresolved"
			}
			_, e = tx.SupplierPurchase.UpdateOne(current).SetIssue("").SetState(state).SetNextCheck(s.now()).AddVersion(1).SetUpdatedAt(s.now()).Save(ctx)
		}
		return e
	})
}

func (s *Purchaser) holdPrevious(ctx context.Context, purchaseID string) error {
	return s.transaction(ctx, func(tx *ent.Tx) error {
		row, err := tx.SupplierPurchase.Get(ctx, purchaseID)
		if err != nil {
			return err
		}
		// Do not steal an in-flight lease. Its response will record evidence, but
		// apply must preserve this quarantine rather than reopening delivery.
		if _, err = tx.SupplierPurchase.UpdateOne(row).SetState("held").SetIssue("previous_attempt_changed").AddVersion(1).SetUpdatedAt(s.now()).Save(ctx); err != nil {
			return err
		}
		return s.projectDelivery(ctx, tx, row, "held", "previous_attempt_changed")
	})
}
