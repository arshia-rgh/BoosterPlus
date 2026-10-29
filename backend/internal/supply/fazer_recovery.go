package supply

import (
	"context"
	"errors"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

const fazerRecoveryLimit = 3

var errFazerRecoveryDeferred = errors.New("FazerCards recovery is not due")

func (s *Purchaser) recoverFazer(ctx context.Context, row *ent.SupplierPurchase, lease string, native *ent.SupplierNativeAttempt, stored fazerRequest, reservedUntil time.Time) error {
	if row.NextCheck.After(s.now()) || native.LastReplayAt != nil && s.now().Before(native.LastReplayAt.Add(time.Minute)) {
		return s.deferFazerRecovery(ctx, row.ID, lease)
	}
	// There is no reference in native list/detail responses. Never match a
	// purchase using a similar recipient, SKU, amount or creation timestamp.
	if !fazerRecoverable(row, native, s.now()) {
		return s.holdFazerRecovery(ctx, row.ID, lease, "recovery_review")
	}
	prepared, err := fazercards.BuildCreateRequest(stored.Expected)
	if err != nil || prepared.Digest() != native.RequestDigest {
		return s.holdFazerRecovery(ctx, row.ID, lease, "request_evidence_review")
	}
	quote, err := s.fazer.QuoteOffer(ctx, *row.Product, row.OfferID, suppliers.Decimal(row.Quantity))
	binding := suppliers.ListingBinding{Connection: suppliers.FazerProduction, MerchantID: row.MerchantID, Product: *row.Product, OfferID: row.OfferID}
	if err != nil || !validFreshQuote(quote, binding, suppliers.Decimal(row.Quantity)) || !fazerCheckedCost(quote.TotalCost, row) {
		return s.holdFazerRecovery(ctx, row.ID, lease, "recovery_review")
	}
	checkedAt := s.now()
	// Recover verifies the merchant, then invokes this claim immediately before
	// one identical POST. A crash consumes the claim; it cannot reset the key,
	// original cost snapshot, first-attempt time or shared supplier selection.
	claimed := false
	result, createErr := s.fazer.Recover(ctx, prepared, native.CreatedAt, func(ctx context.Context) error {
		err := s.transaction(ctx, func(tx *ent.Tx) error {
			current, e := s.fazerLeased(ctx, tx, row.ID, lease)
			if e != nil {
				return e
			}
			entry, request, e := s.loadFazerRequest(ctx, tx, current)
			defer clear(request.Body)
			defer clear(request.Expected.Recipients)
			if e != nil {
				return e
			}
			if current.NextCheck.After(s.now()) || entry.LastReplayAt != nil && s.now().Before(entry.LastReplayAt.Add(time.Minute)) {
				return errFazerRecoveryDeferred
			}
			slot, e := tx.SupplierReadSlot.Get(ctx, current.MerchantID)
			if e != nil {
				return e
			}
			if slot.NextAt.After(reservedUntil) && slot.NextAt.After(s.now()) {
				return errFazerRecoveryDeferred
			}
			if current.Version != row.Version || !fazerRecoverable(current, entry, s.now()) || entry.ReplayCount != native.ReplayCount || entry.RequestDigest != prepared.Digest() || !entry.CreatedAt.Equal(native.CreatedAt) || s.now().Before(checkedAt) || s.now().Sub(checkedAt) >= time.Minute || !validFreshQuote(quote, binding, suppliers.Decimal(current.Quantity)) || !fazerCheckedCost(quote.TotalCost, current) {
				return ErrConflict
			}
			if e = s.purchaseConnection(ctx, tx, current, true); e != nil {
				return e
			}
			if e = paid(ctx, tx, current); e != nil {
				return e
			}
			if _, e = tx.SupplierNativeAttempt.UpdateOne(entry).AddReplayCount(1).SetLastReplayAt(s.now()).SetUpdatedAt(s.now()).Save(ctx); e != nil {
				return e
			}
			return audit(ctx, tx, "", current.ID, "purchase_recovery_claimed", current.Version, s.now())
		})
		claimed = err == nil
		return err
	})
	if !claimed {
		if errors.Is(createErr, errFazerRecoveryDeferred) {
			return s.deferFazerRecovery(ctx, row.ID, lease)
		}
		return s.holdFazerRecovery(ctx, row.ID, lease, "recovery_review")
	}
	return s.recordFazerCreation(ctx, row.ID, lease, native.ReplayCount+1, result, createErr)
}

func (s *Purchaser) deferFazerRecovery(ctx context.Context, id, lease string) error {
	return s.transaction(ctx, func(tx *ent.Tx) error {
		row, err := s.fazerLeased(ctx, tx, id, lease)
		if err != nil {
			return err
		}
		slot, err := tx.SupplierReadSlot.Get(ctx, row.MerchantID)
		if err != nil {
			return err
		}
		return s.deferFazer(ctx, tx, row, maxTime(row.NextCheck, slot.NextAt), row.Issue)
	})
}

func (s *Purchaser) holdFazerRecovery(ctx context.Context, id, lease, issue string) error {
	return s.transaction(ctx, func(tx *ent.Tx) error {
		row, err := s.fazerLeased(ctx, tx, id, lease)
		if err != nil {
			return err
		}
		native, err := tx.SupplierNativeAttempt.Get(ctx, attemptID(row))
		if err != nil {
			return err
		}
		if needsManualReview(row.Issue) || (row.State != "sending" && row.State != "unresolved") || row.ProviderID != nil || row.ProviderStatus != "" || native.PublicID != nil || native.ProviderID != nil {
			return ErrConflict
		}
		if _, err = tx.SupplierNativeAttempt.UpdateOne(native).SetReplayAllowed(false).SetUpdatedAt(s.now()).Save(ctx); err != nil {
			return err
		}
		return s.deferFazer(ctx, tx, row, s.now().Add(time.Minute), issue)
	})
}

func fazerRecoverable(row *ent.SupplierPurchase, native *ent.SupplierNativeAttempt, now time.Time) bool {
	return row.Product != nil && row.PostClaimed && row.ProviderID == nil && row.ProviderStatus == "" &&
		(row.State == "sending" || row.State == "unresolved") &&
		(row.Issue == "" || row.Issue == "create_uncertain") &&
		native.ProviderID == nil && native.PublicID == nil && native.ReplayAllowed &&
		native.ReplayCount >= 0 && native.ReplayCount < fazerRecoveryLimit &&
		fazercards.RecoveryAllowed(native.CreatedAt, now)
}
