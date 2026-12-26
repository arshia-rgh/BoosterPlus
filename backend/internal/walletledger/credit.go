package walletledger

import (
	"context"
	"database/sql"
	"errors"
	"time"
)

// CreditFunding shows staff how an order that used granted credit was paid.
// Customers, sellers and boosters never receive it.
type CreditFunding struct {
	CreditMinor string          `json:"credit_minor"`
	CashMinor   string          `json:"cash_minor"`
	TotalMinor  string          `json:"total_minor"`
	Approval    *CreditApproval `json:"approval,omitempty"`
}

// CreditApproval is the owner's recorded decision to pay such an order in cash.
type CreditApproval struct {
	Name   string    `json:"name"`
	Reason string    `json:"reason"`
	At     time.Time `json:"at"`
}

// OwnerPay is pay for credit-funded orders that only the owner can approve now.
// More is set when there are more than OwnerPayLimit; the rest is then partial.
type OwnerPay struct {
	Count int
	Minor int64
	More  bool
}

// OwnerPayLimit bounds how many waiting payments are read and added up.
const OwnerPayLimit = 50

// Add counts one payment and reports whether to read on.
func (p *OwnerPay) Add(minor string) (bool, error) {
	n, err := Cents(minor)
	if err != nil {
		return false, err
	}
	if p.Count == OwnerPayLimit {
		p.More = true
		return false, nil
	}
	p.Count++
	p.Minor += n
	return true, nil
}

// OrderCredit reads the stored sources of one order's purchase. It returns nil
// when no granted credit paid for the order. A later refund changes nothing
// here. kind and reference name the pay entry that an owner approval credited;
// the entry keeps the role the approver had then.
func OrderCredit(ctx context.Context, db DB, order, kind, reference string) (*CreditFunding, error) {
	var user string
	var total int64
	err := One(ctx, db, "SELECT user_id,-(available_delta+promo_delta) FROM wallet_entries WHERE kind='purchase' AND reference_id=? AND promo_delta<>0", []any{order}, &user, &total)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	paid, err := readOriginal(ctx, db, user, order, total)
	if err != nil {
		return nil, err
	}
	out := &CreditFunding{CreditMinor: decimal(paid.promo), CashMinor: decimal(paid.cash), TotalMinor: decimal(total)}
	var approval CreditApproval
	err = One(ctx, db, "SELECT COALESCE(NULLIF(TRIM(u.staff_alias),''),u.display_name),COALESCE(e.reason,''),e.created_at FROM wallet_entries e JOIN users u ON u.id=e.actor_id WHERE e.kind=? AND e.reference_id=? AND JSON_UNQUOTE(JSON_EXTRACT(e.source_context,'$.actor_role'))='owner'", []any{kind, reference}, &approval.Name, &approval.Reason, &approval.At)
	if errors.Is(err, sql.ErrNoRows) {
		return out, nil
	}
	if err != nil {
		return nil, err
	}
	out.Approval = &approval
	return out, nil
}
