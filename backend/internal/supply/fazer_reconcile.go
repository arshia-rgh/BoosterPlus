package supply

import (
	"context"
	"errors"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
)

func (s *Purchaser) reconcileFazer(ctx context.Context, row *ent.SupplierPurchase, lease string) error {
	var native *ent.SupplierNativeAttempt
	var stored fazerRequest
	reserved := false
	err := s.transaction(ctx, func(tx *ent.Tx) error {
		current, e := s.fazerLeased(ctx, tx, row.ID, lease)
		if e != nil {
			return e
		}
		native, stored, e = s.loadFazerRequest(ctx, tx, current)
		if e != nil {
			return e
		}
		// Both list and detail reads share the durable merchant slot. Failed
		// reads still consume it; key rotation and multiple workers cannot reset it.
		slot, e := tx.SupplierReadSlot.Get(ctx, current.MerchantID)
		if ent.IsNotFound(e) {
			slot, e = tx.SupplierReadSlot.Create().SetID(current.MerchantID).SetNextAt(s.now()).Save(ctx)
		}
		if e != nil {
			return e
		}
		if slot.NextAt.After(s.now()) {
			return s.deferFazer(ctx, tx, current, slot.NextAt, "")
		}
		_, e = tx.SupplierReadSlot.UpdateOne(slot).SetNextAt(s.now().Add(fazercards.OrderListInterval)).Save(ctx)
		reserved = e == nil
		return e
	})
	defer clear(stored.Expected.Recipients)
	defer clear(stored.Body)
	if err != nil {
		return s.afterSendFailure(ctx, row.ID, lease, "request_evidence_review")
	}
	if !reserved {
		return nil
	}
	if native.PublicID != nil {
		observed, e := s.fazer.Order(ctx, *native.PublicID)
		if e != nil {
			return s.fazerReadFailure(ctx, row.ID, lease, e)
		}
		stored.Expected.KnownPublicID = *native.PublicID
		if native.ProviderID == nil {
			return s.afterSendFailure(ctx, row.ID, lease, "identity_mismatch")
		}
		stored.Expected.KnownID = *native.ProviderID
		bound, e := fazercards.BindOrder(stored.Expected, observed)
		if e != nil {
			return s.transaction(ctx, func(tx *ent.Tx) error {
				current, readErr := s.fazerLeased(ctx, tx, row.ID, lease)
				if readErr != nil {
					return readErr
				}
				entry, readErr := s.attempt(ctx, tx, current)
				if readErr != nil {
					return readErr
				}
				return s.holdFazerObservation(ctx, tx, current, entry, observed, "identity_mismatch")
			})
		}
		return s.applyFazer(ctx, row.ID, lease, stored.Expected, observed, bound)
	}
	cursor := native.Scan
	if cursor == nil {
		value, e := s.fazer.NewOrderScan(attemptID(row), 100)
		if e != nil {
			return s.afterSendFailure(ctx, row.ID, lease, "request_evidence_review")
		}
		cursor = &value
	}
	page, err := s.fazer.FindOrderPage(ctx, attemptID(row), *cursor)
	if err != nil {
		return s.fazerReadFailure(ctx, row.ID, lease, err)
	}
	return s.transaction(ctx, func(tx *ent.Tx) error {
		current, e := s.fazerLeased(ctx, tx, row.ID, lease)
		if e != nil {
			return e
		}
		entry, e := tx.SupplierNativeAttempt.Get(ctx, attemptID(current))
		if e != nil {
			return e
		}
		if entry.PublicID != nil || !routingEqual(entry.Scan, native.Scan) {
			return ErrConflict
		}
		next, issue := s.now().Add(time.Minute), "not_visible_yet"
		update := tx.SupplierNativeAttempt.UpdateOne(entry).SetUpdatedAt(s.now())
		switch page.State {
		case fazercards.OrderSearchFound:
			if page.Match == nil || page.Match.ID == "" || page.Match.PublicID == "" || page.Next != nil {
				return ErrConflict
			}
			update.SetProviderID(page.Match.ID).SetPublicID(page.Match.PublicID).ClearScan()
			next, issue = s.now().Add(fazercards.OrderListInterval), ""
		case fazercards.OrderSearchIncomplete:
			if page.Match != nil {
				return ErrConflict
			}
			if page.Next == nil {
				issue = "search_limit_review"
			} else {
				update.SetScan(page.Next)
			}
		case fazercards.OrderSearchNotObserved:
			if page.Match != nil || page.Next != nil {
				return ErrConflict
			}
			update.ClearScan() // Next maintenance starts a new scan, never a POST.
		default:
			return ErrConflict
		}
		if _, e = update.Save(ctx); e != nil {
			return e
		}
		return s.deferFazer(ctx, tx, current, next, issue)
	})
}

func (s *Purchaser) fazerLeased(ctx context.Context, tx *ent.Tx, id, lease string) (*ent.SupplierPurchase, error) {
	row, err := tx.SupplierPurchase.Get(ctx, id)
	if err != nil {
		return nil, err
	}
	if !row.PostClaimed || row.LeaseOwner != lease || row.LeaseUntil == nil || !row.LeaseUntil.After(s.now()) {
		return nil, ErrConflict
	}
	if err = s.purchaseConnection(ctx, tx, row, false); err != nil {
		return nil, err
	}
	return row, nil
}

func (s *Purchaser) deferFazer(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase, next time.Time, issue string) error {
	_, err := tx.SupplierPurchase.UpdateOne(row).SetLeaseOwner("").ClearLeaseUntil().SetNextCheck(next).SetIssue(issue).AddVersion(1).SetUpdatedAt(s.now()).Save(ctx)
	return err
}

func (s *Purchaser) fazerReadFailure(ctx context.Context, id, lease string, cause error) error {
	return s.transaction(ctx, func(tx *ent.Tx) error {
		row, err := s.fazerLeased(ctx, tx, id, lease)
		if err != nil {
			return err
		}
		issue, delay := "status_unavailable", time.Minute
		var read *fazercards.ReadError
		if errors.As(cause, &read) && read.RetryAfter > 0 {
			delay = max(delay, read.RetryAfter)
			slot, e := tx.SupplierReadSlot.Get(ctx, row.MerchantID)
			if e != nil {
				return e
			}
			if _, e = tx.SupplierReadSlot.UpdateOne(slot).SetNextAt(maxTime(slot.NextAt, s.now().Add(delay))).Save(ctx); e != nil {
				return e
			}
		}
		if errors.Is(cause, fazercards.ErrEvidence) || errors.Is(cause, fazercards.ErrInvalid) {
			issue = "identity_mismatch"
		}
		return s.deferFazer(ctx, tx, row, s.now().Add(delay), issue)
	})
}

func maxTime(a, b time.Time) time.Time {
	if a.After(b) {
		return a
	}
	return b
}
