package reports

import (
	"context"
	"errors"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// Sum is a number of records and their exact USD cents, split by source.
type Sum struct {
	Count        int
	Cash, Credit int64
}

// Total is the full amount, cash and spending credit together.
func (s Sum) Total() int64 { return s.Cash + s.Credit }

// Foreign is the paid orders of one currency other than USD, in its own cents.
type Foreign struct {
	Currency string
	Count    int
	Minor    int64
}

// Figures counts one period by the same rows and times as the staff reports.
// Top-ups fund wallets and paid orders spend them, so the two are never added.
type Figures struct {
	Customers                int
	Boosting, Shop, Accounts int       // orders created, unpaid ones included
	Paid                     Sum       // confirmed USD receipts; a later refund does not remove one
	PaidForeign              []Foreign // not part of Paid; see paidFigures
	Topups, TakenBack        Sum
	Refunds                  Sum // by the time the money went back
	Completed                int
}

// Orders is every order created in the period.
func (f Figures) Orders() int { return f.Boosting + f.Shop + f.Accounts }

// ReadFigures counts [from, to). It checks no one's access: call it only for a
// reader that is already limited to the owner, and never from a route.
func ReadFigures(ctx context.Context, tx *ent.Tx, from, to time.Time) (Figures, error) {
	from, to = from.UTC(), to.UTC()
	var out Figures
	if !from.Before(to) {
		return out, ErrInvalid
	}
	period := []any{from, to}
	if err := walletledger.One(ctx, tx, "SELECT COUNT(*) FROM users WHERE portal='customer' AND created_at>=? AND created_at<?", period, &out.Customers); err != nil {
		return Figures{}, err
	}
	if err := walletledger.One(ctx, tx, "SELECT COALESCE(SUM(kind IN ('custom','package')),0),COALESCE(SUM(kind='shop'),0),COALESCE(SUM(kind='account'),0) FROM orders WHERE created_at>=? AND created_at<?", period, &out.Boosting, &out.Shop, &out.Accounts); err != nil {
		return Figures{}, err
	}
	if err := paidFigures(ctx, tx, period, &out); err != nil {
		return Figures{}, err
	}
	if err := walletFigures(ctx, tx, period, &out); err != nil {
		return Figures{}, err
	}
	// A completed order keeps the time it was completed, written just before the
	// event, so the state index bounds the search; the minute covers that gap.
	if err := walletledger.One(ctx, tx, "SELECT COUNT(*) FROM orders o WHERE o.state='completed' AND o.state_changed_at>=? AND EXISTS(SELECT 1 FROM order_events e WHERE e.order_id=o.id AND e.action IN ('approve_completion','account_acknowledge') AND e.created_at>=? AND e.created_at<?)", []any{from.Add(-time.Minute), from, to}, &out.Completed); err != nil {
		return Figures{}, err
	}
	return out, nil
}

// paidFigures keeps currencies apart. Orders are paid from the USD wallet, but
// the direct checkout before 22 October 2026 also took EUR and GBP. The amount
// is stored as text, which SUM alone would add up as an inexact float.
func paidFigures(ctx context.Context, tx *ent.Tx, period []any, out *Figures) (err error) {
	rows, err := tx.QueryContext(ctx, "SELECT UPPER(a.currency) c,COUNT(*),SUM(CAST(a.amount_minor AS SIGNED)),COALESCE(SUM(-w.promo_delta),0) FROM payment_receipts r JOIN payment_allocations a ON a.receipt_id=r.id LEFT JOIN wallet_entries w ON w.id=r.record_id AND w.kind='purchase' WHERE r.state='confirmed' AND r.created_at>=? AND r.created_at<? GROUP BY c ORDER BY c", period...)
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	for rows.Next() {
		var v Foreign
		var credit int64
		if err = rows.Scan(&v.Currency, &v.Count, &v.Minor, &credit); err != nil {
			return err
		}
		if v.Currency == "USD" {
			out.Paid = Sum{v.Count, v.Minor - credit, credit}
		} else {
			out.PaidForeign = append(out.PaidForeign, v)
		}
	}
	return rows.Err()
}

// walletFigures leaves granted credit out: it is a gift, not money received.
func walletFigures(ctx context.Context, tx *ent.Tx, period []any, out *Figures) (err error) {
	rows, err := tx.QueryContext(ctx, "SELECT kind,COUNT(*),SUM(available_delta),SUM(promo_delta) FROM wallet_entries WHERE kind IN ('topup','topup_takeback','refund','legacy_refund') AND created_at>=? AND created_at<? GROUP BY kind", period...)
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	for rows.Next() {
		var kind string
		var v Sum
		if err = rows.Scan(&kind, &v.Count, &v.Cash, &v.Credit); err != nil {
			return err
		}
		switch kind {
		case "topup":
			out.Topups = v
		case walletledger.KindTakeBack:
			out.TakenBack = Sum{v.Count, -v.Cash, -v.Credit}
		default:
			out.Refunds = Sum{out.Refunds.Count + v.Count, out.Refunds.Cash + v.Cash, out.Refunds.Credit + v.Credit}
		}
	}
	return rows.Err()
}
