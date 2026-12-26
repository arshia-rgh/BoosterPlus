package payments

import (
	"context"
	"database/sql"
	"errors"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
)

// SellerPay is one seller's pay that waits for the owner.
type SellerPay struct {
	ID string
	// AmountMinor is what an approval pays now, in USD: less than the agreement
	// after a reviewed refund.
	AmountMinor string
	// SettlementID is the review that set the amount, if there was one.
	SettlementID string
}

// SellerPayWaiting lists seller pay that is due and that only the owner may
// approve, because granted credit paid for the sale: all of it, latest first, or
// only the named one. It reads in a transaction of its own without the finance
// lock, so it never delays a payment. Pay that cannot be read is an error beside
// the rest of the list.
func (s *Store) SellerPayWaiting(ctx context.Context, only string) (_ []SellerPay, err error) {
	tx, err := s.client.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelReadCommitted})
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, tx.Rollback()) }()
	query := tx.MoneyTransfer.Query().Where(approvable, creditFundedSale)
	if only != "" {
		query.Where(moneytransfer.IDEQ(only))
	}
	rows, err := query.Order(ent.Desc(moneytransfer.FieldCreatedAt), ent.Desc(moneytransfer.FieldID)).Limit(100).All(ctx)
	if err != nil {
		return nil, err
	}
	out := []SellerPay{}
	for _, row := range rows {
		pay, e := s.sellerPay(ctx, tx, row)
		if e != nil {
			err = errors.Join(err, e)
		} else if pay != nil {
			out = append(out, *pay)
		}
	}
	return out, err
}

// sellerPay returns nil for pay that is not the owner's turn: not due yet, or
// held by a case, a refund or a review.
func (s *Store) sellerPay(ctx context.Context, tx *ent.Tx, row *ent.MoneyTransfer) (*SellerPay, error) {
	// Without credit it is PLAYORA's own purchase from this seller, sold on.
	credit, err := sellerCredit(ctx, tx.Client(), row)
	if err != nil || credit == nil {
		return nil, err
	}
	if _, err = s.sellerEligible(ctx, tx, row); errors.Is(err, ErrConflict) || ent.IsNotFound(err) {
		return nil, nil
	} else if err != nil {
		return nil, err
	}
	// An old payout has no review until its USD offer is accepted.
	review, err := sellerSettlementReview(ctx, tx.Client(), row)
	if err != nil || review == nil || review.PayableMinor == "0" {
		return nil, err
	}
	return &SellerPay{ID: row.ID, AmountMinor: review.PayableMinor, SettlementID: review.DecisionID}, nil
}
