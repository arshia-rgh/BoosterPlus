// Package walletledger posts immutable USD-cent movements with their source
// operation in the caller's transaction. A wallet lock serializes withdrawals,
// spending, refunds and incoming credits, even across independent entry points.
package walletledger

import (
	"context"
	"database/sql"
	"errors"
	"strconv"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
)

var (
	// ErrInvalid rejects an unsupported amount or missing source.
	ErrInvalid = errors.New("invalid wallet amount")
	// ErrConflict protects prior entries and refund limits.
	ErrConflict = errors.New("wallet reference conflict")
	// ErrInsufficient leaves an underfunded transaction unapplied.
	ErrInsufficient = errors.New("insufficient available wallet balance")
	// ErrFrozen prevents spending while Finance investigates a reversal.
	ErrFrozen = errors.New("wallet under review")
)

// KindTakeBack is the ledger entry of a refunded top-up payment taken back.
const KindTakeBack = "topup_takeback"

// Cents accepts canonical positive USD minor units within the payment contract limit.
func Cents(value string) (int64, error) {
	n, err := strconv.ParseInt(value, 10, 64)
	if err != nil || n < 1 || n > 999999999999 || strconv.FormatInt(n, 10) != value {
		return 0, ErrInvalid
	}
	return n, nil
}

// DB provides SQL reads from an existing Ent transaction or client.
type DB interface {
	QueryContext(context.Context, string, ...any) (*sql.Rows, error)
}

// One runs a single-row lookup through an Ent client or transaction.
func One(ctx context.Context, q DB, query string, args []any, dest ...any) (err error) {
	rows, err := q.QueryContext(ctx, query, args...)
	if err != nil {
		return err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	if !rows.Next() {
		if err = rows.Err(); err != nil {
			return err
		}
		return sql.ErrNoRows
	}
	return rows.Scan(dest...)
}

// Credit posts one sourced increase in spendable funds.
func Credit(ctx context.Context, tx *ent.Tx, user, kind, reference, amount string, at time.Time) error {
	n, err := Cents(amount)
	if err != nil {
		return err
	}
	return post(ctx, tx, user, kind, reference, "", n, 0, 0, at)
}

// Debit charges an order against spendable funds.
func Debit(ctx context.Context, tx *ent.Tx, user, kind, reference, amount string, at time.Time) error {
	n, err := Cents(amount)
	if err != nil {
		return err
	}
	return post(ctx, tx, user, kind, reference, reference, -n, 0, 0, at)
}

// RefundOrder caps all wallet refunds against the original paid amount.
func RefundOrder(ctx context.Context, tx *ent.Tx, user, orderID, reference, amount, paidCap string, at time.Time, metadata ...Metadata) error {
	if len(metadata) > 1 {
		return ErrInvalid
	}
	var attribution Metadata
	if len(metadata) == 1 {
		attribution = metadata[0]
	}
	return refundOrder(ctx, tx, user, orderID, reference, amount, paidCap, at, attribution)
}

// Hold removes funds from the available balance when a withdrawal is requested.
func Hold(ctx context.Context, tx *ent.Tx, user, reference, amount string, at time.Time, metadata ...Metadata) error {
	n, err := Cents(amount)
	if err != nil {
		return err
	}
	return post(ctx, tx, user, "withdrawal_hold", reference, "", -n, n, 0, at, metadata...)
}

// DecideHold captures a completed withdrawal or releases the hold on failure.
func DecideHold(ctx context.Context, tx *ent.Tx, user, reference, amount string, release bool, at time.Time, metadata ...Metadata) error {
	n, err := Cents(amount)
	if err != nil {
		return err
	}
	if release {
		return post(ctx, tx, user, "withdrawal_release", reference, "", n, -n, 0, at, metadata...)
	}
	return post(ctx, tx, user, "withdrawal_completed", reference, "", 0, -n, 0, at, metadata...)
}

// CompletePausedHold captures a withdrawal that was already sent when the wallet
// was paused. Only the owner's recorded exception may call it (card #17).
func CompletePausedHold(ctx context.Context, tx *ent.Tx, user, reference, amount string, at time.Time, metadata Metadata) error {
	n, err := Cents(amount)
	if err != nil {
		return err
	}
	_, err = postMovement(ctx, tx, movement{user: user, kind: "withdrawal_completed", reference: reference, held: -n, metadata: metadata, at: at, whilePaused: true})
	return err
}

// TakeBack removes the credit of a refunded top-up payment from available cash,
// also while the wallet is paused for it. The payment record is the reference,
// so a payment can be taken back only once (card #17).
func TakeBack(ctx context.Context, tx *ent.Tx, user, record string, cents int64, at time.Time, metadata Metadata) error {
	if cents < 1 {
		return ErrInvalid
	}
	_, err := postMovement(ctx, tx, movement{user: user, kind: KindTakeBack, reference: record, cash: -cents, metadata: metadata, at: at, whilePaused: true})
	return err
}

// Resume ends the pause that Freeze started.
func Resume(ctx context.Context, tx *ent.Tx, user string) error {
	_, err := tx.ExecContext(ctx, "UPDATE wallets SET version=version+1,frozen=FALSE WHERE user_id=? AND frozen=TRUE", user)
	return err
}

// Freeze prevents further spending and new withdrawal claims after a provider reversal.
func Freeze(ctx context.Context, tx *ent.Tx, user string) error {
	_, err := tx.ExecContext(ctx, "INSERT INTO wallets(user_id,frozen) VALUES (?,TRUE) ON DUPLICATE KEY UPDATE version=version+IF(frozen,0,1),frozen=TRUE", user)
	return err
}

func post(ctx context.Context, tx *ent.Tx, user, kind, ref, order string, available, held, refundCap int64, at time.Time, metadata ...Metadata) error {
	if refundCap != 0 || len(metadata) > 1 {
		return ErrInvalid
	}
	var attribution Metadata
	if len(metadata) == 1 {
		attribution = metadata[0]
	}
	_, err := postMovement(ctx, tx, movement{user: user, kind: kind, reference: ref, order: order, cash: available, held: held, metadata: attribution, at: at})
	return err
}
