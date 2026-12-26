package payments

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"math/big"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownerevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// ErrTopupCredited and ErrTopupChanged tell staff why nothing was credited.
var (
	ErrTopupCredited = errors.New("payment already credited")
	ErrTopupChanged  = errors.New("payment changed since review")
)

// The reasons a provider payment needs staff, or no longer does.
const (
	topupPartial        = "partial"
	topupLate           = "late"
	topupOverpaid       = "overpaid"
	topupExtraPartial   = "extra_partial"
	topupExtraFull      = "extra_full"
	topupFull           = "full" // paid in full, but an earlier refund stopped the automatic credit
	topupUnknown        = "unknown"
	topupRefunded       = "refunded"
	topupRefundedUnpaid = "refunded_unpaid" // refunded before anything was credited
	topupTooSmall       = "too_small"       // worth less than a cent, so there is nothing to credit
)

// TopupPayment is one provider payment for a top-up that needs, or had, a staff
// decision. Only staff receive it.
type TopupPayment struct {
	RecordID   string     `json:"record_id"`
	PaymentID  string     `json:"payment_id"`
	Kind       string     `json:"kind"`
	Status     string     `json:"status"`
	Received   string     `json:"received"`
	Expected   string     `json:"expected"`
	Currency   string     `json:"currency"`
	Network    string     `json:"network"`
	ValueMinor string     `json:"value_minor"`
	Creditable bool       `json:"creditable"`
	ArrivedAt  *time.Time `json:"arrived_at"`
	CheckedAt  time.Time  `json:"checked_at"`
	// Unanswered means the last check got no answer from the provider.
	Unanswered bool                `json:"unanswered"`
	Credit     *TopupPaymentCredit `json:"credit"`
	// MissingMinor is what available cash lacks to take a refunded payment back.
	MissingMinor string `json:"missing_minor"`
	// TakenBack is the staff decision that took a refunded payment back.
	TakenBack *TopupPaymentCredit `json:"taken_back"`
}

// TopupPaymentCredit is one recorded staff decision about a payment's money.
type TopupPaymentCredit struct {
	AmountMinor string    `json:"amount_minor"`
	Staff       string    `json:"staff"`
	Reason      string    `json:"reason"`
	CreatedAt   time.Time `json:"created_at"`
}

// TopupNotice tells the customer what happened to money that did not match the
// top-up. It never carries a payment ID, a staff name or the staff reason.
type TopupNotice struct {
	Kind        string `json:"kind"`
	AmountMinor string `json:"amount_minor"`
	Credited    bool   `json:"credited"`
	// Short means available cash does not cover a refunded payment yet.
	Short  bool `json:"short"`
	record string
}

// topupWorth is received ÷ expected × the amount asked for, from the payment's
// own quote, rounded down to the cent (owner's rule, card #17).
func topupWorth(amount int64, p nowpayments.Payment) (int64, bool) {
	received, err := p.ActuallyPaid.Rational()
	if err != nil || received.Sign() <= 0 {
		return 0, false
	}
	expected, err := p.PayAmount.Rational()
	if err != nil || expected.Sign() <= 0 {
		return 0, false
	}
	worth := new(big.Rat).Mul(new(big.Rat).Quo(received, expected), new(big.Rat).SetInt64(amount))
	cents := new(big.Int).Quo(worth.Num(), worth.Denom())
	if cents.Sign() == 0 {
		return 0, true
	}
	value, err := walletledger.Cents(cents.String())
	return value, err == nil
}

// reviewTopupPayment says why one payment needs staff and what it is worth. An
// empty kind means there is nothing to decide. Keep it in step with
// walletledger.TopupMoneyWaiting.
func reviewTopupPayment(row topupEvidence, p nowpayments.Payment, refunded bool) (kind string, value int64, creditable bool) {
	own, extra := row.payment != "" && row.payment == p.ID, row.payment != "" && row.payment != p.ID
	amount, err := walletledger.Cents(row.amount)
	if err == nil && own && refunded {
		return topupRefunded, amount, false // also when the invoice contradicted its terms
	}
	if err != nil || slices.Contains([]string{"new", "creating", "uncertain", "terms_review"}, row.state) {
		return "", 0, false
	}
	worth, known := topupWorth(amount, p)
	if refunded {
		if extra {
			return "", 0, false
		}
		return topupRefundedUnpaid, worth, false
	}
	if slices.Contains([]string{"confirming", "confirmed", "sending"}, p.Status) {
		return "", 0, false
	}
	received, err := p.ActuallyPaid.Rational()
	empty := err == nil && received.Sign() <= 0
	price, err := p.PriceAmount.Rational()
	// A report that contradicts this top-up is saved but is never worth money.
	matches := err == nil && p.PriceCurrency == "usd" && price.Cmp(new(big.Rat).SetFrac64(amount, 100)) == 0 && row.invoice == p.InvoiceID &&
		codePattern.MatchString(p.PayCurrency) && codePattern.MatchString(p.Network)
	if own {
		if p.Status == "finished" && known && worth > amount {
			if !matches {
				return topupUnknown, 0, false
			}
			return topupOverpaid, worth - amount, true
		}
		return "", 0, false
	}
	if empty && (extra || p.Status != "finished" && p.Status != "partially_paid") || extra && known && worth == 0 {
		return "", 0, false
	}
	if !known || !matches || !slices.Contains([]string{"partially_paid", "finished", "expired", "failed", "cancelled", "canceled"}, p.Status) {
		return topupUnknown, 0, false
	}
	if worth == 0 {
		return topupTooSmall, 0, false
	}
	short := p.Status == "partially_paid" || worth < amount
	switch {
	case extra && short:
		kind = topupExtraPartial
	case extra:
		kind = topupExtraFull
	case p.Status == "expired":
		kind = topupLate
	case short:
		kind = topupPartial
	default:
		kind = topupFull
	}
	return kind, worth, true
}

type topupCredit struct{ kind, amount, actor, key string }

func topupCreditFor(ctx context.Context, db walletledger.DB, record string) (*topupCredit, error) {
	var out topupCredit
	err := walletledger.One(ctx, db, "SELECT kind,amount_minor,actor_id,request_key FROM wallet_topup_credits WHERE record_id=?", []any{record}, &out.kind, &out.amount, &out.actor, &out.key)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return &out, err
}

// grown reports whether more arrived on a payment after staff credited it. It
// is shown for investigation; a payment is never credited a second time.
func (c topupCredit) grown(amount int64, p nowpayments.Payment) bool {
	worth, known := topupWorth(amount, p)
	if c.kind == topupOverpaid {
		worth -= amount
	}
	credited, err := walletledger.Cents(c.amount)
	return err == nil && known && worth > credited
}

func placeholders(ids []string) (string, []any) {
	args := make([]any, len(ids))
	for i, id := range ids {
		args[i] = id
	}
	return "(" + strings.TrimSuffix(strings.Repeat("?,", len(ids)), ",") + ")", args
}

// topupReview holds the payments of one top-up that staff act on, undecided
// ones first, and the cash from that top-up that was not taken back.
type topupReview struct {
	payments []TopupPayment
	credited int64
}

func topupReviews(ctx context.Context, db walletledger.DB, ids []string) (map[string]topupReview, error) {
	out := map[string]topupReview{}
	if len(ids) == 0 {
		return out, nil
	}
	type row struct {
		id, record, data, staff string
		issue                   string
		terms                   topupEvidence
		checked                 time.Time
		kind, amount, reason    sql.NullString
		at, paid, refunded      sql.NullTime
		cash                    int64
		back, backStaff, backBy sql.NullString
		backAt                  sql.NullTime
		payment                 nowpayments.Payment
	}
	in, args := placeholders(ids)
	rows, err := walletRows(ctx, db, "SELECT t.id,t.amount_minor,t.state,COALESCE(t.invoice_id,''),COALESCE(t.credited_payment_id,''),r.id,r.data,r.issue,r.checked_at,r.first_paid_at,r.refunded_at,c.kind,c.amount_minor,c.reason,c.created_at,COALESCE(CASE WHEN a.staff_alias<>'' THEN a.staff_alias ELSE a.display_name END,''),COALESCE(w.available_minor,0),-e.available_delta,e.reason,CASE WHEN b.staff_alias<>'' THEN b.staff_alias ELSE b.display_name END,e.created_at FROM wallet_topups t JOIN payment_records r ON r.account=t.merchant_account AND r.attempt_id=t.id LEFT JOIN wallet_topup_credits c ON c.record_id=r.id LEFT JOIN users a ON a.id=c.actor_id LEFT JOIN wallets w ON w.user_id=t.user_id LEFT JOIN wallet_entries e ON e.kind='"+walletledger.KindTakeBack+"' AND e.reference_id=r.id LEFT JOIN users b ON b.id=e.actor_id WHERE t.id IN "+in+" ORDER BY r.created_at,r.id", args, func(s scanner) (v row, e error) {
		if e = s.Scan(&v.id, &v.terms.amount, &v.terms.state, &v.terms.invoice, &v.terms.payment, &v.record, &v.data, &v.issue, &v.checked, &v.paid, &v.refunded, &v.kind, &v.amount, &v.reason, &v.at, &v.staff, &v.cash, &v.back, &v.backBy, &v.backStaff, &v.backAt); e != nil {
			return v, e
		}
		return v, json.Unmarshal([]byte(v.data), &v.payment)
	})
	if err != nil {
		return nil, err
	}
	for _, v := range rows {
		if v.payment.ID == "" {
			continue // never answered by the provider
		}
		review := out[v.id]
		kind, value, creditable := reviewTopupPayment(v.terms, v.payment, v.refunded.Valid)
		item := TopupPayment{RecordID: v.record, PaymentID: v.payment.ID, Status: v.payment.Status, Received: string(v.payment.ActuallyPaid), Expected: string(v.payment.PayAmount), Currency: v.payment.PayCurrency, Network: v.payment.Network, CheckedAt: v.checked, Unanswered: v.issue == "provider_unavailable"}
		if v.paid.Valid {
			item.ArrivedAt = &v.paid.Time
		}
		automatic := v.terms.payment == v.payment.ID && (!v.kind.Valid || v.kind.String == topupOverpaid)
		var put int64 // what this payment put in the wallet
		if automatic {
			if put, err = walletledger.Cents(v.terms.amount); err != nil {
				return nil, err
			}
		}
		if v.kind.Valid {
			amount, e := walletledger.Cents(v.amount.String)
			if e != nil {
				return nil, e
			}
			put += amount
			kind, value, creditable = v.kind.String, amount, false
			if v.refunded.Valid {
				kind, value = topupRefunded, put
			}
			item.Credit = &TopupPaymentCredit{AmountMinor: v.amount.String, Staff: v.staff, Reason: v.reason.String, CreatedAt: v.at.Time}
		}
		if v.back.Valid {
			kind, value, put = topupTakenBack, put, 0
			item.TakenBack = &TopupPaymentCredit{AmountMinor: v.back.String, Staff: v.backStaff.String, Reason: v.backBy.String, CreatedAt: v.backAt.Time}
		} else if kind == topupRefunded {
			item.MissingMinor = missingCash(value, v.cash)
		}
		review.credited += put
		if kind != "" {
			item.Kind, item.Creditable = kind, creditable
			if kind != topupUnknown {
				item.ValueMinor = strconv.FormatInt(value, 10)
			}
			review.payments = append(review.payments, item)
		}
		out[v.id] = review
	}
	for id, review := range out {
		slices.SortStableFunc(review.payments, func(a, b TopupPayment) int { return a.rank() - b.rank() })
		out[id] = review
	}
	return out, nil
}

// rank puts money waiting for a decision before finished and refunded payments.
func (p TopupPayment) rank() int {
	switch {
	case p.Creditable:
		return 0
	case p.Kind == topupUnknown:
		return 1
	case p.Kind == topupTakenBack:
		return 3
	case p.Credit == nil || p.Kind == topupRefunded:
		return 2
	}
	return 3
}

// notice is the customer's view of the payment that matters most: a refund
// that paused the wallet, then money waiting, then the newest staff credit.
func (r topupReview) notice() *TopupNotice {
	if len(r.payments) == 0 {
		return nil
	}
	shown := r.payments[0]
	if shown.rank() == 3 {
		shown = r.payments[len(r.payments)-1]
	}
	if i := slices.IndexFunc(r.payments, func(p TopupPayment) bool { return p.Kind == topupRefunded }); i >= 0 {
		shown = r.payments[i]
	}
	if shown.Kind == topupTooSmall {
		return nil // nothing comes next, so the ordinary state says enough
	}
	return &TopupNotice{Kind: shown.Kind, AmountMinor: shown.ValueMinor, Credited: shown.rank() == 3 && shown.Kind != topupTakenBack, record: shown.RecordID}
}

// addTopupNotices explains unmatched money on the customer's own top-ups.
// "short" holds the refunded payments that available cash does not cover.
func addTopupNotices(ctx context.Context, db walletledger.DB, topups []WalletTopup, short map[string]bool) error {
	ids := make([]string, len(topups))
	for i, v := range topups {
		ids[i] = v.ID
	}
	reviews, err := topupReviews(ctx, db, ids)
	if err != nil {
		return err
	}
	for i := range topups {
		if notice := reviews[topups[i].ID].notice(); notice != nil {
			notice.Short = short[notice.record]
			topups[i].Notice = notice
		}
	}
	return nil
}

// TopupCreditInput confirms the amount staff reviewed. The server works out the
// amount; a different one here only means that the payment changed.
type TopupCreditInput struct {
	RequestKey  string `json:"request_key"`
	AmountMinor string `json:"amount_minor"`
	Reason      string `json:"reason"`
	Checked     bool   `json:"checked"`
}

// CreditTopupPayment puts what arrived in the customer's wallet as cash. The
// security row it locks also serializes provider observations, and the credit's
// primary key and the ledger's unique reference refuse a second credit.
func (s *Store) CreditTopupPayment(ctx context.Context, p *identity.Principal, topup, recordID string, input TopupCreditInput) (WalletDeposits, error) {
	if !validID(topup) || !validID(recordID) || !validID(input.RequestKey) || !input.Checked || !validText(input.Reason, 10, 2000) {
		return WalletDeposits{}, ErrInvalid
	}
	err := s.auth.AuthorizedTransaction(ctx, p, "admin", true, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := topupRow(ctx, tx, topup)
		if errors.Is(e, sql.ErrNoRows) {
			return &ent.NotFoundError{}
		}
		if e != nil {
			return e
		}
		record, e := tx.PaymentRecord.Get(ctx, recordID)
		if e != nil {
			return e
		}
		if record.Account != s.account || row.account != record.Account || record.AttemptID != topup {
			return &ent.NotFoundError{}
		}
		prior, e := topupCreditFor(ctx, tx, recordID)
		if e != nil {
			return e
		}
		if prior != nil {
			if prior.actor == current.User.ID && prior.key == input.RequestKey && prior.amount == input.AmountMinor {
				return nil // the same request again: its answer was lost
			}
			return ErrTopupCredited
		}
		payment, e := decode[nowpayments.Payment](record.Data)
		if e != nil {
			return e
		}
		kind, value, creditable := reviewTopupPayment(row, payment, record.RefundedAt != nil)
		amount := strconv.FormatInt(value, 10)
		if !creditable || amount != input.AmountMinor {
			return ErrTopupChanged
		}
		customer, e := tx.User.Get(ctx, row.user)
		if e != nil {
			return e
		}
		if customer.DeletedAt != nil {
			return ErrConflict
		}
		at := s.instant()
		if _, e = tx.ExecContext(ctx, "INSERT INTO wallet_topup_credits(record_id,topup_id,kind,amount_minor,request_key,actor_id,reason,created_at) VALUES (?,?,?,?,?,?,?,?)", recordID, topup, kind, value, input.RequestKey, current.User.ID, input.Reason, at); e != nil {
			return e
		}
		if e = walletledger.CreditRecorded(ctx, tx, row.user, "topup", recordID, amount, walletledger.Metadata{ActorID: current.User.ID, Reason: input.Reason}, at); e != nil {
			return e
		}
		// The first credit closes the top-up, so no later report can credit it
		// automatically; any other payment is an extra one from here on.
		if _, e = tx.ExecContext(ctx, "UPDATE wallet_topups SET credited_payment_id=?,state='settled',checkout_url='' WHERE id=? AND credited_payment_id IS NULL", payment.ID, topup); e != nil {
			return e
		}
		// Money that still counts again, after an earlier payment was taken back.
		if _, e = tx.ExecContext(ctx, "UPDATE wallet_topups SET state='settled' WHERE id=? AND state='taken_back'", topup); e != nil {
			return e
		}
		if _, e = tx.PaymentRecord.UpdateOneID(recordID).SetState("settled").SetIssue("").Save(ctx); e != nil {
			return e
		}
		if e = ownerevents.ToppedUpByStaff(ctx, tx, topup, recordID); e != nil {
			return e
		}
		return s.auditWith(ctx, tx, current, "wallet_topup_credited", topup, map[string]string{"record_id": recordID, "amount_minor": amount, "kind": kind})
	})
	if err != nil {
		return WalletDeposits{}, err
	}
	return s.Deposits(ctx, p, "", "", "", topup)
}
