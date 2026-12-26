package payments

import (
	"context"
	"errors"

	entsql "entgo.io/ent/dialect/sql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// CustomerFunds is what customer wallets hold in USD cents. Credit is granted
// spending credit that is still unused; it is not part of Cash or Held.
type CustomerFunds struct{ Cash, Held, Credit int64 }

// ReadCustomerFunds checks no one's access: call it only for a reader that is
// already limited to the owner, never from a route.
func ReadCustomerFunds(ctx context.Context, tx *ent.Tx) (out CustomerFunds, err error) {
	err = walletledger.One(ctx, tx, "SELECT COALESCE(SUM(w.available_minor),0),COALESCE(SUM(w.held_minor),0),COALESCE(SUM(w.promo_minor),0) FROM wallets w JOIN users u ON u.id=w.user_id WHERE u.portal='customer'", nil, &out.Cash, &out.Held, &out.Credit)
	return out, err
}

func creditFundedSale(selector *entsql.Selector) {
	selector.Where(entsql.ExprP("EXISTS(SELECT 1 FROM account_listings l JOIN account_reservations r ON r.active_listing_id=l.id AND r.state='paid' JOIN wallet_entries w ON w.kind='purchase' AND w.reference_id=r.order_id AND w.promo_delta<>0 WHERE l.state='sold' AND l.offer_id=" + selector.C(moneytransfer.FieldSellerOfferID) + ")"))
}

// SellerOwnerPay adds up the seller payouts that the finance page shows as the
// owner's turn. It checks no one's access: call it only for a reader that is
// already limited to the owner, never from a route.
func (s *Store) SellerOwnerPay(ctx context.Context, tx *ent.Tx) (out walletledger.OwnerPay, err error) {
	const most = 1000
	// The states are those an approval accepts. sellerCredit and sellerEligible
	// decide the rest; the query only leaves out sales without spending credit.
	rows, err := tx.MoneyTransfer.Query().Where(moneytransfer.KindEQ("seller_payout"), moneytransfer.StateIn("recipient_pending", "verified"), moneytransfer.CurrentAttemptEQ(""), creditFundedSale).Order(ent.Asc(moneytransfer.FieldID)).Limit(most + 1).All(ctx)
	if err != nil {
		return out, err
	}
	for i, row := range rows {
		if i == most {
			return out, ErrConflict
		}
		credit, e := sellerCredit(ctx, tx.Client(), row)
		if e != nil {
			return out, e
		}
		if credit == nil {
			continue
		}
		if _, e = s.sellerEligible(ctx, tx, row); errors.Is(e, ErrConflict) || ent.IsNotFound(e) {
			continue
		} else if e != nil {
			return out, e
		}
		// An old payout has no review until its USD offer is accepted.
		review, e := sellerSettlementReview(ctx, tx.Client(), row)
		if e != nil {
			return out, e
		}
		if review == nil || review.PayableMinor == "0" {
			continue
		}
		if more, e := out.Add(review.PayableMinor); e != nil || !more {
			return out, e
		}
	}
	return out, nil
}
