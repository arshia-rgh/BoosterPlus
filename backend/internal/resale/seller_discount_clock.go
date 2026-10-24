package resale

import (
	"context"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountreservation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/sellerdiscount"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
)

// sellerReviewDeadline counts only the time available to review. Reservation
// intervals are clipped to this request and merged, so earlier review time is
// never reset and an already-expired request cannot be revived by a new hold.
func (s *Store) sellerReviewDeadline(ctx context.Context, tx *ent.Tx, row *ent.SellerDiscount, now time.Time) (time.Time, error) {
	deadline := row.CreatedAt.Add(SellerReviewHours * time.Hour)
	coveredUntil := row.CreatedAt
	var cursor *ent.AccountReservation
	for {
		query := tx.AccountReservation.Query().Where(accountreservation.ListingIDEQ(row.ListingID), accountreservation.UpdatedAtGTE(row.CreatedAt), accountreservation.CreatedAtLT(now)).
			Order(ent.Asc(accountreservation.FieldCreatedAt), ent.Asc(accountreservation.FieldID)).Limit(100)
		if cursor != nil {
			query.Where(accountreservation.Or(accountreservation.CreatedAtGT(cursor.CreatedAt), accountreservation.And(accountreservation.CreatedAtEQ(cursor.CreatedAt), accountreservation.IDGT(cursor.ID))))
		}
		rows, err := query.All(ctx)
		if err != nil {
			return time.Time{}, err
		}
		for _, hold := range rows {
			start, end := hold.CreatedAt, hold.UpdatedAt
			if hold.State == "reserved" || hold.State == "payment_hold" {
				end = now
			}
			if start.Before(coveredUntil) {
				start = coveredUntil
			}
			if end.After(now) {
				end = now
			}
			if !start.Before(deadline) {
				return deadline, nil // Later holds cannot move an expired deadline.
			}
			if end.After(start) {
				deadline = deadline.Add(end.Sub(start))
				coveredUntil = end
			}
		}
		if len(rows) < 100 {
			return deadline, nil
		}
		cursor = rows[len(rows)-1]
	}
}

// refreshPendingDiscounts materializes derived closures before filtering the
// staff queue. Keyset batches bound memory and avoid losing rows as they close.
func (s *Store) refreshPendingDiscounts(ctx context.Context, tx *ent.Tx) error {
	after := ""
	for {
		rows, err := tx.SellerDiscount.Query().Where(sellerdiscount.StateEQ(discounts.SellerPending), sellerdiscount.IDGT(after)).Order(ent.Asc(sellerdiscount.FieldID)).Limit(100).All(ctx)
		if err != nil {
			return err
		}
		for _, row := range rows {
			listing, e := tx.AccountListing.Get(ctx, row.ListingID)
			if e != nil {
				return e
			}
			offer, e := tx.SellerOffer.Get(ctx, row.OfferID)
			if e != nil {
				return e
			}
			view, e := s.derivedView(ctx, tx, row, listing, offer)
			if e != nil {
				return e
			}
			if view.state != discounts.SellerExpired && view.state != discounts.SellerClosed {
				continue
			}
			if _, e = tx.SellerDiscount.Update().Where(sellerdiscount.IDEQ(row.ID), sellerdiscount.VersionEQ(row.Version), sellerdiscount.StateEQ(discounts.SellerPending)).AddVersion(1).SetState(view.state).ClearPendingListingID().SetUpdatedAt(s.instant()).Save(ctx); e != nil {
				return e
			}
		}
		if len(rows) < 100 {
			return nil
		}
		after = rows[len(rows)-1].ID
	}
}

// ReconcileSellerDiscountRequests is shared by staff queue/count projections.
// Its transaction and clock are supplied by the authenticated caller.
func ReconcileSellerDiscountRequests(ctx context.Context, tx *ent.Tx, now time.Time) error {
	store := &Store{now: func() time.Time { return now }}
	return store.refreshPendingDiscounts(ctx, tx)
}
