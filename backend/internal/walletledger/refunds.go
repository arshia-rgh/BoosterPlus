package walletledger

import (
	"context"
	"database/sql"
	"errors"
	"math/big"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
)

// RefundFunding is the exact class restoration at the currently credited total.
// Pending refund reservations are independently enforced against the same paid
// limit by walletrefund and payments, before the caller posts this movement.
type RefundFunding struct {
	Cash          int64    `json:"cash_minor,string"`
	Promo         int64    `json:"promo_minor,string"`
	PriorRefunded int64    `json:"prior_refunded_minor,string"`
	Sources       []Source `json:"sources"`
}

// ProportionalCash uses cumulative integer arithmetic so every partial credit
// is monotonic and the last credit restores the exact original cash amount.
func ProportionalCash(refunded, originalCash, paid int64) (int64, error) {
	if paid < 1 || refunded < 0 || refunded > paid || originalCash < 0 || originalCash > paid {
		return 0, ErrConflict
	}
	n := new(big.Int).Mul(big.NewInt(refunded), big.NewInt(originalCash))
	n.Quo(n, big.NewInt(paid))
	return n.Int64(), nil
}

type originalFunding struct {
	id          string
	cash, promo int64
	sources     []Source
}

func readOriginal(ctx context.Context, db DB, user, order string, limit int64) (out originalFunding, err error) {
	err = One(ctx, db, "SELECT id,-available_delta,-promo_delta FROM wallet_entries WHERE user_id=? AND order_id=? AND reference_id=? AND kind='purchase'", []any{user, order, order}, &out.id, &out.cash, &out.promo)
	if err != nil {
		return out, err
	}
	if out.cash < 0 || out.promo < 0 || out.cash > limit || out.promo != limit-out.cash {
		return out, ErrConflict
	}
	out.sources, err = entrySources(ctx, db, out.id)
	if err != nil {
		return out, err
	}
	if len(out.sources) == 0 && out.promo == 0 {
		// Schema59 purchases and refunds are permanently cash, not grants.
		out.sources = []Source{{Key: "cash", Amount: -out.cash}}
	}
	var cash, promo int64
	for _, source := range out.sources {
		if source.Amount >= 0 || source.Amount < -limit {
			return out, ErrConflict
		}
		if source.Key == "cash" {
			cash -= source.Amount
		} else {
			promo -= source.Amount
		}
		if cash > out.cash || promo > out.promo {
			return out, ErrConflict
		}
	}
	if cash != out.cash || promo != out.promo {
		return out, ErrConflict
	}
	return out, nil
}

// PlanRefund reads the exact future cash and grant restoration. Callers use a
// consistent snapshot for review, then recheck under Lock when approving it.
func PlanRefund(ctx context.Context, db DB, user, order, amount, paidCap string) (out RefundFunding, err error) {
	n, e1 := Cents(amount)
	limit, e2 := Cents(paidCap)
	if e1 != nil || e2 != nil {
		return out, ErrInvalid
	}
	original, err := readOriginal(ctx, db, user, order, limit)
	if err != nil {
		return out, err
	}
	var cashBefore, promoBefore int64
	err = One(ctx, db, "SELECT COALESCE(SUM(available_delta),0),COALESCE(SUM(promo_delta),0) FROM wallet_entries WHERE user_id=? AND order_id=? AND kind='refund'", []any{user, order}, &cashBefore, &promoBefore)
	if err != nil {
		return out, err
	}
	if cashBefore < 0 || promoBefore < 0 || cashBefore > original.cash || promoBefore > original.promo {
		return out, ErrConflict
	}
	prior := cashBefore + promoBefore
	if prior > limit-n {
		return out, ErrConflict
	}
	expectedCash, err := ProportionalCash(prior, original.cash, limit)
	if err != nil || expectedCash != cashBefore {
		return out, ErrConflict
	}
	cashAfter, err := ProportionalCash(prior+n, original.cash, limit)
	if err != nil {
		return out, err
	}
	promoAfter := prior + n - cashAfter
	out = RefundFunding{Cash: cashAfter - cashBefore, Promo: promoAfter - promoBefore, PriorRefunded: prior, Sources: []Source{}}
	var consumedPromo int64
	for _, source := range original.sources {
		if source.Key == "cash" {
			if out.Cash > 0 {
				out.Sources = append(out.Sources, Source{Key: "cash", Amount: out.Cash, Ordinal: source.Ordinal})
			}
			continue
		}
		paid := -source.Amount
		before := min(max(promoBefore-consumedPromo, 0), paid)
		after := min(max(promoAfter-consumedPromo, 0), paid)
		var recorded int64
		err = One(ctx, db, "SELECT COALESCE(SUM(s.amount_delta),0) FROM wallet_entry_sources s JOIN wallet_entries e ON e.id=s.entry_id WHERE e.kind='refund' AND e.user_id=? AND e.order_id=? AND s.user_id=? AND s.order_id=? AND s.source_key=?", []any{user, order, user, order, source.Key}, &recorded)
		if err != nil {
			return out, err
		}
		if recorded != before {
			return out, ErrConflict
		}
		if after > before {
			out.Sources = append(out.Sources, Source{Key: source.Key, Amount: after - before, Ordinal: source.Ordinal})
		}
		consumedPromo += paid
	}
	return out, nil
}

func refundOrder(ctx context.Context, tx *ent.Tx, user, order, reference, amount, paidCap string, at time.Time, metadata Metadata) error {
	n, err := Cents(amount)
	if err != nil {
		return err
	}
	if _, err = Cents(paidCap); err != nil {
		return err
	}
	if _, err = Lock(ctx, tx, user); err != nil {
		return err
	}
	var priorUser, priorOrder string
	var priorCash, priorPromo int64
	err = One(ctx, tx, "SELECT user_id,order_id,available_delta,promo_delta FROM wallet_entries WHERE kind='refund' AND reference_id=?", []any{reference}, &priorUser, &priorOrder, &priorCash, &priorPromo)
	if err == nil {
		if priorUser != user || priorOrder != order || priorCash < 0 || priorPromo < 0 || priorCash > n || priorPromo != n-priorCash {
			return ErrConflict
		}
		return nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	plan, err := PlanRefund(ctx, tx, user, order, amount, paidCap)
	if err != nil {
		return err
	}
	_, err = postMovement(ctx, tx, movement{user: user, kind: "refund", reference: reference, order: order, cash: plan.Cash, promo: plan.Promo, sources: plan.Sources, metadata: metadata, at: at})
	return err
}
