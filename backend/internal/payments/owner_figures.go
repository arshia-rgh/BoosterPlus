package payments

import (
	"context"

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

// approvable is a seller payout in a state that an approval accepts. sellerPay
// decides the rest; creditFundedSale only leaves out sales without spending credit.
var approvable = moneytransfer.And(moneytransfer.KindEQ("seller_payout"), moneytransfer.StateIn("recipient_pending", "verified"), moneytransfer.CurrentAttemptEQ(""))

func creditFundedSale(selector *entsql.Selector) {
	selector.Where(entsql.ExprP("EXISTS(SELECT 1 FROM account_listings l JOIN account_reservations r ON r.active_listing_id=l.id AND r.state='paid' JOIN wallet_entries w ON w.kind='purchase' AND w.reference_id=r.order_id AND w.promo_delta<>0 WHERE l.state='sold' AND l.offer_id=" + selector.C(moneytransfer.FieldSellerOfferID) + ")"))
}

// SellerOwnerPay adds up the seller payouts that the finance page shows as the
// owner's turn. It checks no one's access: call it only for a reader that is
// already limited to the owner, never from a route.
func (s *Store) SellerOwnerPay(ctx context.Context, tx *ent.Tx) (out walletledger.OwnerPay, err error) {
	const most = 1000
	rows, err := tx.MoneyTransfer.Query().Where(approvable, creditFundedSale).Order(ent.Asc(moneytransfer.FieldID)).Limit(most + 1).All(ctx)
	if err != nil {
		return out, err
	}
	for i, row := range rows {
		if i == most {
			return out, ErrConflict
		}
		pay, e := s.sellerPay(ctx, tx, row)
		if e != nil {
			return out, e
		}
		if pay == nil {
			continue
		}
		if more, e := out.Add(pay.AmountMinor); e != nil || !more {
			return out, e
		}
	}
	return out, nil
}
