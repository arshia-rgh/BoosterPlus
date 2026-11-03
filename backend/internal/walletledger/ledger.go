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

	"github.com/google/uuid"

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
func RefundOrder(ctx context.Context, tx *ent.Tx, user, orderID, reference, amount, paidCap string, at time.Time) error {
	n, err := Cents(amount)
	if err != nil {
		return err
	}
	limit, err := Cents(paidCap)
	if err != nil {
		return err
	}
	return post(ctx, tx, user, "refund", reference, orderID, n, 0, limit, at)
}

// Hold removes funds from the available balance when a withdrawal is requested.
func Hold(ctx context.Context, tx *ent.Tx, user, reference, amount string, at time.Time) error {
	n, err := Cents(amount)
	if err != nil {
		return err
	}
	return post(ctx, tx, user, "withdrawal_hold", reference, "", -n, n, 0, at)
}

// DecideHold captures a completed withdrawal or releases the hold on failure.
func DecideHold(ctx context.Context, tx *ent.Tx, user, reference, amount string, release bool, at time.Time) error {
	n, err := Cents(amount)
	if err != nil {
		return err
	}
	if release {
		return post(ctx, tx, user, "withdrawal_release", reference, "", n, -n, 0, at)
	}
	return post(ctx, tx, user, "withdrawal_completed", reference, "", 0, -n, 0, at)
}

// Freeze prevents further spending and new withdrawal claims after a provider reversal.
func Freeze(ctx context.Context, tx *ent.Tx, user string) error {
	_, err := tx.ExecContext(ctx, "INSERT INTO wallets(user_id,frozen) VALUES (?,TRUE) ON DUPLICATE KEY UPDATE frozen=TRUE", user)
	return err
}

func post(ctx context.Context, tx *ent.Tx, user, kind, ref, order string, available, held, refundCap int64, at time.Time) error {
	if user == "" || kind == "" || ref == "" {
		return ErrInvalid
	}
	if _, err := tx.ExecContext(ctx, "INSERT INTO wallets(user_id) VALUES (?) ON DUPLICATE KEY UPDATE user_id=VALUES(user_id)", user); err != nil {
		return err
	}
	var balance, reserved int64
	var frozen bool
	if err := One(ctx, tx, "SELECT available_minor,held_minor,frozen FROM wallets WHERE user_id=? FOR UPDATE", []any{user}, &balance, &reserved, &frozen); err != nil {
		return err
	}
	var prevUser, prevOrder string
	var prevAvailable, prevHeld int64
	err := One(ctx, tx, "SELECT user_id,order_id,available_delta,held_delta FROM wallet_entries WHERE kind=? AND reference_id=?", []any{kind, ref}, &prevUser, &prevOrder, &prevAvailable, &prevHeld)
	if err == nil {
		if prevUser != user || prevOrder != order || prevAvailable != available || prevHeld != held {
			return ErrConflict
		}
		return nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	if frozen && available < 0 {
		return ErrFrozen
	}
	if balance < -available || reserved < -held {
		return ErrInsufficient
	}
	if refundCap > 0 {
		var prior int64
		if err = One(ctx, tx, "SELECT COALESCE(SUM(available_delta),0) FROM wallet_entries WHERE order_id=? AND kind='refund'", []any{order}, &prior); err != nil {
			return err
		}
		if prior > refundCap-available {
			return ErrConflict
		}
	}
	if _, err = tx.ExecContext(ctx, "INSERT INTO wallet_entries(id,user_id,kind,reference_id,order_id,available_delta,held_delta,created_at) VALUES (?,?,?,?,?,?,?,?)", uuid.NewString(), user, kind, ref, order, available, held, at); err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, "UPDATE wallets SET available_minor=available_minor+?,held_minor=held_minor+? WHERE user_id=?", available, held, user)
	return err
}
