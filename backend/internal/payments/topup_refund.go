package payments

import (
	"context"
	"database/sql"
	"errors"
	"strconv"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// ErrRefundTaken tells staff that this payment's money was already taken back.
var ErrRefundTaken = errors.New("refunded payment already taken back")

const topupTakenBack = "taken_back"

// WalletRefund is a credited top-up payment that the provider refunded and that
// staff have not taken back yet. Only staff receive it.
type WalletRefund struct {
	RecordID     string `json:"record_id"`
	TopupID      string `json:"topup_id"`
	AmountMinor  string `json:"amount_minor"`
	MissingMinor string `json:"missing_minor"`
	// PausedAt is absent when a top-up in terms review paused the wallet too:
	// that moment is not recorded.
	PausedAt *time.Time `json:"paused_at"`
	// OtherPause means the wallet stays paused even when every refund is taken
	// back, because Finance still reviews another top-up.
	OtherPause bool `json:"other_pause"`
	user       string
	amount     int64
}

// CustomerRefunds tells the customer what a paused wallet still owes, without a
// payment ID or a staff detail. It is absent while something else keeps the
// wallet paused too: taking the money back would not resume it then.
type CustomerRefunds struct {
	AmountsMinor []string `json:"amounts_minor"`
	MissingMinor string   `json:"missing_minor"`
}

// WalletPause tells staff that a withdrawal's wallet is paused, and what still
// has to be taken back from it.
type WalletPause struct {
	Refunds     int    `json:"refunds"`
	AmountMinor string `json:"amount_minor"`
}

// refundedAmount is the cash that payment "r" put in the wallet for top-up "t":
// the automatic credit, the staff credit "c", or both for an overpaid payment.
const refundedAmount = "(IF(t.credited_payment_id=r.payment_id AND (c.record_id IS NULL OR c.kind='overpaid'),t.amount_minor,0)+COALESCE(c.amount_minor,0))"

// openRefunds lists what has to be taken back from these wallets, oldest first.
func openRefunds(ctx context.Context, db walletledger.DB, users []string) ([]WalletRefund, error) {
	if len(users) == 0 {
		return nil, nil
	}
	in, args := placeholders(users)
	return walletRows(ctx, db, "SELECT t.user_id,r.id,t.id,"+refundedAmount+" FROM wallet_topups t JOIN payment_records r ON r.account=t.merchant_account AND r.attempt_id=t.id LEFT JOIN wallet_topup_credits c ON c.record_id=r.id LEFT JOIN wallet_entries e ON e.kind='"+walletledger.KindTakeBack+"' AND e.reference_id=r.id WHERE t.user_id IN "+in+" AND r.refunded_at IS NOT NULL AND e.id IS NULL AND (t.credited_payment_id=r.payment_id OR c.record_id IS NOT NULL) ORDER BY r.refunded_at,r.id", args, func(row scanner) (x WalletRefund, err error) {
		err = row.Scan(&x.user, &x.RecordID, &x.TopupID, &x.amount)
		x.AmountMinor = strconv.FormatInt(x.amount, 10)
		return x, err
	})
}

// missingCash is what available cash lacks to cover the amount.
func missingCash(amount, cash int64) string { return strconv.FormatInt(max(0, amount-cash), 10) }

// pausedElsewhere is true when the wallet is also paused for a top-up whose
// invoice contradicted its terms and whose credit still counts. A refunded
// credit does not count: taking it back leaves nothing of that top-up to review.
func pausedElsewhere(ctx context.Context, db walletledger.DB, user string) (other bool, err error) {
	err = walletledger.One(ctx, db, "SELECT EXISTS(SELECT 1 FROM wallet_topups t JOIN payment_records r ON r.account=t.merchant_account AND r.attempt_id=t.id LEFT JOIN wallet_topup_credits c ON c.record_id=r.id WHERE t.user_id=? AND t.state='terms_review' AND r.refunded_at IS NULL AND (t.credited_payment_id=r.payment_id OR c.record_id IS NOT NULL))", []any{user}, &other)
	return other, err
}

// pausedSince is when the current pause began: the first refund of the unbroken
// row of refunds that still pauses the wallet, whether or not that first one was
// taken back meanwhile. It is nil when a top-up in terms review belongs to the
// same pause, because that moment is not recorded.
func pausedSince(ctx context.Context, db walletledger.DB, user string) (*time.Time, error) {
	type cause struct {
		refunded, taken sql.NullTime
		terms           bool
	}
	causes, err := walletRows(ctx, db, "SELECT r.refunded_at,e.created_at,t.state='terms_review' FROM wallet_topups t JOIN payment_records r ON r.account=t.merchant_account AND r.attempt_id=t.id LEFT JOIN wallet_topup_credits c ON c.record_id=r.id LEFT JOIN wallet_entries e ON e.kind=? AND e.reference_id=r.id WHERE t.user_id=? AND (t.credited_payment_id=r.payment_id OR c.record_id IS NOT NULL) AND (r.refunded_at IS NOT NULL OR t.state='terms_review') ORDER BY r.refunded_at,r.id", []any{walletledger.KindTakeBack, user}, func(row scanner) (x cause, err error) {
		return x, row.Scan(&x.refunded, &x.taken, &x.terms)
	})
	if err != nil {
		return nil, err
	}
	var since, until time.Time // "until" is zero while a refund of the row is open
	terms := false
	for _, x := range causes {
		if !x.refunded.Valid {
			return nil, nil
		}
		if since.IsZero() || !until.IsZero() && x.refunded.Time.After(until) {
			since, until, terms = x.refunded.Time, x.taken.Time, false
		} else if !x.taken.Valid || !until.IsZero() && x.taken.Time.After(until) {
			until = x.taken.Time
		}
		terms = terms || x.terms
	}
	if since.IsZero() || terms {
		return nil, nil
	}
	return &since, nil
}

func pausedRefunds(ctx context.Context, db walletledger.DB, user string, balance WalletBalance) ([]WalletRefund, error) {
	if !balance.Frozen {
		return []WalletRefund{}, nil
	}
	cash, err := strconv.ParseInt(balance.AvailableMinor, 10, 64)
	if err != nil {
		return nil, err
	}
	refunds, err := openRefunds(ctx, db, []string{user})
	if err != nil {
		return nil, err
	}
	since, err := pausedSince(ctx, db, user)
	if err != nil {
		return nil, err
	}
	other, err := pausedElsewhere(ctx, db, user)
	for i := range refunds {
		refunds[i].PausedAt = since
		refunds[i].MissingMinor = missingCash(refunds[i].amount, cash)
		refunds[i].OtherPause = other
	}
	return refunds, err
}

// customerRefunds also names the payments that available cash does not cover:
// the cash goes to the oldest refunds that fit, as staff are offered them.
func customerRefunds(ctx context.Context, db walletledger.DB, user string, balance WalletBalance) (*CustomerRefunds, map[string]bool, error) {
	refunds, err := pausedRefunds(ctx, db, user, balance)
	if err != nil || len(refunds) == 0 {
		return nil, nil, err
	}
	cash, err := strconv.ParseInt(balance.AvailableMinor, 10, 64)
	out, short, total, left := &CustomerRefunds{}, map[string]bool{}, int64(0), cash
	for _, refund := range refunds {
		out.AmountsMinor = append(out.AmountsMinor, refund.AmountMinor)
		total += refund.amount
		if refund.amount > left {
			short[refund.RecordID] = true
		} else {
			left -= refund.amount
		}
	}
	out.MissingMinor = missingCash(total, cash)
	if refunds[0].OtherPause {
		out = nil
	}
	return out, short, err
}

func refundTaken(ctx context.Context, db walletledger.DB, record string) (taken bool, err error) {
	err = walletledger.One(ctx, db, "SELECT EXISTS(SELECT 1 FROM wallet_entries WHERE kind=? AND reference_id=?)", []any{walletledger.KindTakeBack, record}, &taken)
	return taken, err
}

// TakeBackInput confirms the refunded amount staff reviewed. The server works
// out the amount; a different one only means that something changed.
type TakeBackInput struct {
	RequestKey  string `json:"request_key"`
	AmountMinor string `json:"amount_minor"`
	Reason      string `json:"reason"`
	Checked     bool   `json:"checked"`
}

// TakeBackRefund takes the credit of one refunded payment out of available cash
// and resumes the wallet when nothing else keeps it paused, in one transaction
// with the wallet row locked. Too little cash leaves everything as it was.
func (s *Store) TakeBackRefund(ctx context.Context, p *identity.Principal, user, recordID string, input TakeBackInput) (AdminWallet, error) {
	if !validID(user) || !validID(recordID) || !validID(input.RequestKey) || !input.Checked || !validText(input.Reason, 10, 2000) {
		return AdminWallet{}, ErrInvalid
	}
	err := s.auth.AuthorizedTransaction(ctx, p, "admin", true, func(tx *ent.Tx, current *identity.Principal) error {
		balance, e := walletledger.Lock(ctx, tx, user)
		if e != nil {
			return e
		}
		var actor, amount, key string
		e = walletledger.One(ctx, tx, "SELECT COALESCE(actor_id,''),-available_delta,COALESCE(JSON_UNQUOTE(JSON_EXTRACT(source_context,'$.request_key')),'') FROM wallet_entries WHERE kind=? AND reference_id=? AND user_id=?", []any{walletledger.KindTakeBack, recordID, user}, &actor, &amount, &key)
		if e == nil {
			if actor == current.User.ID && key == input.RequestKey && amount == input.AmountMinor {
				return nil // the same request again: its answer was lost
			}
			return ErrRefundTaken
		}
		if !errors.Is(e, sql.ErrNoRows) {
			return e
		}
		refunds, e := openRefunds(ctx, tx, []string{user})
		if e != nil {
			return e
		}
		var refund *WalletRefund
		for i := range refunds {
			if refunds[i].RecordID == recordID {
				refund = &refunds[i]
			}
		}
		if refund == nil {
			return &ent.NotFoundError{}
		}
		if !balance.Frozen || refund.AmountMinor != input.AmountMinor {
			return ErrTopupChanged
		}
		at := s.instant()
		if e = walletledger.TakeBack(ctx, tx, user, recordID, refund.amount, at, walletledger.Metadata{ActorID: current.User.ID, Reason: input.Reason, Context: map[string]string{"topup_id": refund.TopupID, "request_key": input.RequestKey}}); e != nil {
			return e
		}
		other, e := pausedElsewhere(ctx, tx, user)
		if e != nil {
			return e
		}
		resumed := len(refunds) == 1 && !other
		if resumed {
			if e = walletledger.Resume(ctx, tx, user); e != nil {
				return e
			}
		}
		if e = s.settleTakenBack(ctx, tx, refund.TopupID, recordID); e != nil {
			return e
		}
		return s.auditWith(ctx, tx, current, "wallet_refund_taken_back", user, map[string]string{"record_id": recordID, "topup_id": refund.TopupID, "amount_minor": refund.AmountMinor, "wallet_resumed": strconv.FormatBool(resumed)})
	})
	if err != nil {
		return AdminWallet{}, err
	}
	return s.InspectWallet(ctx, p, user)
}

// settleTakenBack closes the payment. Its top-up stays in review while another
// of its payments is still to be taken back, and stays credited while one of
// them still counts.
func (s *Store) settleTakenBack(ctx context.Context, tx *ent.Tx, topup, recordID string) error {
	if _, err := tx.PaymentRecord.UpdateOneID(recordID).SetState("closed").SetIssue("").Save(ctx); err != nil {
		return err
	}
	var open, kept bool
	err := walletledger.One(ctx, tx, "SELECT COALESCE(MAX(r.refunded_at IS NOT NULL AND e.id IS NULL),0),COALESCE(MAX(r.refunded_at IS NULL),0) FROM wallet_topups t JOIN payment_records r ON r.account=t.merchant_account AND r.attempt_id=t.id LEFT JOIN wallet_topup_credits c ON c.record_id=r.id LEFT JOIN wallet_entries e ON e.kind=? AND e.reference_id=r.id WHERE t.id=? AND (t.credited_payment_id=r.payment_id OR c.record_id IS NOT NULL)", []any{walletledger.KindTakeBack, topup}, &open, &kept)
	if err != nil || open {
		return err
	}
	state := topupTakenBack
	if kept {
		state = "settled"
	}
	_, err = tx.ExecContext(ctx, "UPDATE wallet_topups SET state=? WHERE id=? AND state<>'terms_review'", state, topup)
	return err
}

// PausedRecord is the owner's record of a transfer that had left before the
// wallet's pause could stop it. Only staff receive it.
type PausedRecord struct {
	Reason    string    `json:"reason"`
	Staff     string    `json:"staff"`
	CreatedAt time.Time `json:"created_at"`
}

// staffWithdrawals adds what only staff see: that the wallet is paused, and the
// owner's reason for a transfer recorded meanwhile.
func staffWithdrawals(ctx context.Context, db walletledger.DB, rows []*WalletWithdrawal) error {
	if len(rows) == 0 {
		return nil
	}
	users, ids := make([]string, len(rows)), make([]string, len(rows))
	for i, row := range rows {
		users[i], ids[i] = row.UserID, row.ID
	}
	in, args := placeholders(users)
	paused, err := walletRows(ctx, db, "SELECT user_id FROM wallets WHERE frozen=TRUE AND user_id IN "+in, args, func(row scanner) (user string, err error) {
		err = row.Scan(&user)
		return user, err
	})
	if err != nil {
		return err
	}
	refunds, err := openRefunds(ctx, db, paused)
	if err != nil {
		return err
	}
	pauses := map[string]*WalletPause{}
	for _, user := range paused {
		pause, total := &WalletPause{}, int64(0)
		for _, refund := range refunds {
			if refund.user == user {
				pause.Refunds++
				total += refund.amount
			}
		}
		pause.AmountMinor = strconv.FormatInt(total, 10)
		pauses[user] = pause
	}
	// Only the owner's exception leaves a reason on a completed withdrawal's entry.
	type record struct {
		id string
		PausedRecord
	}
	in, args = placeholders(ids)
	records, err := walletRows(ctx, db, "SELECT e.reference_id,e.reason,COALESCE(CASE WHEN a.staff_alias<>'' THEN a.staff_alias ELSE a.display_name END,''),e.created_at FROM wallet_entries e LEFT JOIN users a ON a.id=e.actor_id WHERE e.kind='withdrawal_completed' AND e.reason IS NOT NULL AND e.reference_id IN "+in, args, func(row scanner) (x record, err error) {
		err = row.Scan(&x.id, &x.Reason, &x.Staff, &x.CreatedAt)
		return x, err
	})
	if err != nil {
		return err
	}
	for _, row := range rows {
		row.Paused, row.PausedRecord = pauses[row.UserID], nil
		for _, x := range records {
			if x.id == row.ID {
				row.PausedRecord = &x.PausedRecord
			}
		}
	}
	return nil
}

// auditPausedTransfer names the person who held the request and the owner who
// recorded it, and keeps when the money left and when the wallet was paused, or
// that a top-up in terms review paused it at a moment that is not recorded.
func (s *Store) auditPausedTransfer(ctx context.Context, tx *ent.Tx, owner *identity.Principal, w WalletWithdrawal, reason string) error {
	since, err := pausedSince(ctx, tx, w.UserID)
	if err != nil {
		return err
	}
	metadata := map[string]string{"claimed_by": w.ClaimedBy, "recorded_by": owner.User.ID, "reason": reason, "sent_at": w.SentAt.Format(time.RFC3339Nano)}
	if since != nil {
		metadata["pause_cause"], metadata["paused_at"] = "refund", since.UTC().Format(time.RFC3339Nano)
	} else {
		metadata["pause_cause"] = "terms_review"
	}
	return s.auditWith(ctx, tx, owner, "wallet_withdrawal_recorded_paused", w.ID, metadata)
}
