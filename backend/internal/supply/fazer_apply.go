package supply

import (
	"context"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
)

func (s *Purchaser) applyFazer(ctx context.Context, id, lease string, expected fazercards.OrderExpectation, observed fazercards.OrderEvidence, bound fazercards.BoundOrder) error {
	return s.transaction(ctx, func(tx *ent.Tx) error {
		row, err := s.fazerLeased(ctx, tx, id, lease)
		if err != nil {
			return err
		}
		native, stored, err := s.loadFazerRequest(ctx, tx, row)
		if err != nil {
			return err
		}
		defer clear(stored.Expected.Recipients)
		defer clear(stored.Body)
		if native.ProviderID == nil || native.PublicID == nil {
			return ErrConflict
		}
		stored.Expected.KnownID, stored.Expected.KnownPublicID = *native.ProviderID, *native.PublicID
		confirmed, err := fazercards.BindOrder(stored.Expected, observed)
		if err != nil || !routingEqual(expected, stored.Expected) || !routingEqual(confirmed, bound) {
			return ErrConflict
		}
		entry, err := s.attempt(ctx, tx, row)
		if err != nil {
			return err
		}
		if row.ProviderID != nil && *row.ProviderID != observed.PublicID || entry.ProviderID != nil && *entry.ProviderID != observed.PublicID {
			return ErrConflict
		}
		issue, state, code := "", "pending", ""
		if needsManualReview(row.Issue) || fazerTerminal(row.ProviderStatus) && row.ProviderStatus != string(observed.Status) {
			issue = row.Issue
			if !needsManualReview(issue) {
				issue = "terminal_state_changed"
			}
			// Contradictory evidence never replaces the trusted terminal status,
			// including while a financial hold or service case is also active.
			return s.holdFazerObservation(ctx, tx, row, entry, observed, issue)
		}
		switch observed.Status {
		case fazercards.OrderCompleted:
			if observed.Kind == fazercards.GiftCard {
				issue = "delivery_evidence_review"
			} else {
				state = "completed"
			}
		case fazercards.OrderFailed, fazercards.OrderRefund:
			state, code = "failed", "DELIVERY_UNAVAILABLE"
		case fazercards.OrderCreated, fazercards.OrderProcessing:
		default:
			return ErrConflict
		}
		if err = paymentEvidence(ctx, tx, row, true); err != nil {
			issue = "payment_or_case_review"
		}
		if resolved, e := staffResolved(ctx, tx, row.OrderID); e != nil {
			return e
		} else if resolved {
			issue = "after_staff_resolution"
		}
		if issue != "" {
			state = "held"
		}
		disposition := "unknown"
		if state == "failed" {
			disposition = "terminal"
		}
		update := tx.SupplierAttempt.UpdateOne(entry).SetState(string(observed.Status)).SetProviderID(observed.PublicID).SetDisposition(disposition).SetErrorCode(code).SetUpdatedAt(s.now())
		// Retain provider failure prose privately; never copy it into history or
		// infer a customer refund from a returned supplier-wallet balance.
		{
			secret, e := s.fazerDiagnostic(ctx, tx, row, entry, observed.PrivateEvidence())
			if e != nil {
				return e
			}
			update.SetObservationSecretID(secret)
		}
		if _, err = update.Save(ctx); err != nil {
			return err
		}
		purchase := tx.SupplierPurchase.UpdateOne(row).SetProviderID(observed.PublicID).SetProviderStatus(string(observed.Status)).SetActualCost(string(confirmed.ActualCost)).SetState(state).SetIssue(issue).SetLeaseOwner("").ClearLeaseUntil().SetNextCheck(s.now().Add(time.Minute)).AddVersion(1).SetUpdatedAt(s.now())
		if state == "completed" {
			purchase.SetDelivered(row.Quantity)
		}
		if _, err = purchase.Save(ctx); err != nil {
			return err
		}
		if err = s.projectDelivery(ctx, tx, row, state, issue); err != nil {
			return err
		}
		return audit(ctx, tx, "", row.ID, "purchase_observed", row.Version+1, s.now())
	})
}

func fazerTerminal(status string) bool {
	return status == string(fazercards.OrderCompleted) || status == string(fazercards.OrderFailed) || status == string(fazercards.OrderRefund)
}

// Diagnostic evidence is retained even when it contradicts the accepted order.
// It must never replace trusted fulfillment, cost or correlation fields.
func (s *Purchaser) holdFazerObservation(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase, entry *ent.SupplierAttempt, observed fazercards.OrderEvidence, issue string) error {
	secret, err := s.fazerDiagnostic(ctx, tx, row, entry, observed.PrivateEvidence())
	if err != nil {
		return err
	}
	if _, err = tx.SupplierAttempt.UpdateOne(entry).SetObservationSecretID(secret).SetUpdatedAt(s.now()).Save(ctx); err != nil {
		return err
	}
	if _, err = tx.SupplierPurchase.UpdateOne(row).SetState("held").SetIssue(issue).SetLeaseOwner("").ClearLeaseUntil().AddVersion(1).SetUpdatedAt(s.now()).Save(ctx); err != nil {
		return err
	}
	return audit(ctx, tx, "", row.ID, "purchase_evidence_held", row.Version+1, s.now())
}
