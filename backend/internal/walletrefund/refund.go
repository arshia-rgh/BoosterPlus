// Package walletrefund posts explicit, receipt-backed decisions in the caller's transaction.
package walletrefund

import (
	"context"
	"database/sql"
	"errors"
	"math/big"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentallocation"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// ErrConflict rejects a credit that cannot be matched to an available paid amount.
var ErrConflict = errors.New("wallet refund does not match available paid funds")

// Minor converts exact USD units to cents. Historical crypto may use more decimals.
func Minor(amount string) (string, error) {
	value, err := nowpayments.Decimal(amount).Rational()
	if err != nil || value.Sign() <= 0 {
		return "", ErrConflict
	}
	value.Mul(value, big.NewRat(100, 1))
	if !value.IsInt() || !value.Num().IsInt64() {
		return "", ErrConflict
	}
	return value.Num().String(), nil
}

// IsWallet identifies USD obligations settled through the PLAYORA wallet.
func IsWallet(currency, network string) bool {
	return strings.EqualFold(currency, "USD") && network == "wallet"
}

func allocation(ctx context.Context, tx *ent.Tx, receipt *ent.PaymentReceipt) (*ent.PaymentAllocation, error) {
	if !IsWallet(receipt.Currency, receipt.Network) || receipt.State != "confirmed" {
		return nil, ErrConflict
	}
	a, err := tx.PaymentAllocation.Query().Where(paymentallocation.ReceiptIDEQ(receipt.ID), paymentallocation.OrderIDEQ(receipt.OrderID), paymentallocation.CurrencyEQ("USD")).Only(ctx)
	if err != nil {
		return nil, err
	}
	amount, err := Minor(receipt.Amount)
	if err != nil || amount != a.AmountMinor {
		return nil, ErrConflict
	}
	var paid string
	err = walletledger.One(ctx, tx, "SELECT -available_delta FROM wallet_entries WHERE id=? AND reference_id=? AND user_id=? AND kind='purchase' AND order_id=?", []any{receipt.RecordID, receipt.OrderID, receipt.UserID, receipt.OrderID}, &paid)
	if errors.Is(err, sql.ErrNoRows) || err == nil && paid != a.AmountMinor {
		return nil, ErrConflict
	}
	if err != nil {
		return nil, err
	}
	return a, nil
}

// Post credits only the named owner of an allocated wallet receipt.
func Post(ctx context.Context, tx *ent.Tx, receipt *ent.PaymentReceipt, id, amount string, at time.Time) error {
	a, err := allocation(ctx, tx, receipt)
	if err != nil {
		return err
	}
	cents, err := Minor(amount)
	if err != nil {
		return err
	}
	return walletledger.RefundOrder(ctx, tx, receipt.UserID, receipt.OrderID, id, cents, a.AmountMinor, at)
}

// ShopDecision identifies the beneficiary, remaining refundable cents and the
// credit (if any) made specifically with the staff failure decision.
type ShopDecision struct {
	UserID         string `json:"user_id"`
	RemainingMinor string `json:"remaining_minor"`
	CreditedMinor  string `json:"credited_minor"`
}

// ShopQuote reads the original wallet debit and all outstanding refund reserves.
func ShopQuote(ctx context.Context, tx *ent.Tx, order *ent.Order) (*ShopDecision, error) {
	a, err := tx.PaymentAllocation.Query().Where(paymentallocation.ContractIDEQ(order.CurrentContract), paymentallocation.OrderIDEQ(order.ID)).Only(ctx)
	if ent.IsNotFound(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	receipt, err := tx.PaymentReceipt.Get(ctx, a.ReceiptID)
	if err != nil {
		return nil, err
	}
	if !IsWallet(receipt.Currency, receipt.Network) {
		return nil, nil
	}
	if receipt.UserID != order.UserID {
		return nil, ErrConflict
	}
	if _, err = allocation(ctx, tx, receipt); err != nil {
		return nil, err
	}
	rows, err := tx.MoneyTransfer.Query().Where(moneytransfer.ReceiptIDEQ(receipt.ID), moneytransfer.StateNEQ("cancelled")).Limit(101).All(ctx)
	if err != nil {
		return nil, err
	}
	if len(rows) > 100 {
		return nil, ErrConflict
	}
	remaining, ok := new(big.Int).SetString(a.AmountMinor, 10)
	if !ok {
		return nil, ErrConflict
	}
	out := &ShopDecision{UserID: order.UserID, CreditedMinor: "0"}
	for _, row := range rows {
		cents, e := Minor(row.Amount)
		if e != nil {
			return nil, e
		}
		n, ok := new(big.Int).SetString(cents, 10)
		if !ok {
			return nil, ErrConflict
		}
		remaining.Sub(remaining, n)
		if row.CaseID == "" && row.Kind == "refund" && row.State == "confirmed" {
			out.CreditedMinor = cents
		}
	}
	if remaining.Sign() < 0 {
		return nil, ErrConflict
	}
	out.RemainingMinor = remaining.String()
	return out, nil
}

// FailShop credits only the exact remaining amount explicitly reviewed by staff.
func FailShop(ctx context.Context, tx *ent.Tx, order *ent.Order, id, actor, reason, reviewed string, at time.Time) error {
	quote, err := ShopQuote(ctx, tx, order)
	if err != nil {
		return err
	}
	if quote == nil || quote.RemainingMinor != reviewed || quote.RemainingMinor == "0" || quote.CreditedMinor != "0" {
		return ErrConflict
	}
	cents, err := walletledger.Cents(reviewed)
	if err != nil {
		return ErrConflict
	}
	amount := big.NewRat(cents, 100).FloatString(2)
	a, err := tx.PaymentAllocation.Query().Where(paymentallocation.ContractIDEQ(order.CurrentContract), paymentallocation.OrderIDEQ(order.ID)).Only(ctx)
	if err != nil {
		return err
	}
	receipt, err := tx.PaymentReceipt.Get(ctx, a.ReceiptID)
	if err != nil {
		return err
	}
	if err = Post(ctx, tx, receipt, id, amount, at); err != nil {
		return err
	}
	transfer, err := tx.MoneyTransfer.Create().SetID(id).SetRequestHash(id).SetKind("refund").SetOrderID(order.ID).SetReceiptID(receipt.ID).SetCaseID("").SetUserID(order.UserID).SetAccount("wallet").SetCurrency(receipt.Currency).SetNetwork("wallet").SetAmount(amount).SetTerms(reason).SetRecipient(map[string]any{}).SetApprovedBy(actor).SetApprovedAt(at).SetState("confirmed").SetCreatedAt(at).SetUpdatedAt(at).Save(ctx)
	if err != nil {
		return err
	}
	return tx.TransferEvent.Create().SetTransferID(id).SetVersion(transfer.Version).SetAction("wallet_credited").SetActorID(actor).SetCreatedAt(at).SetSnapshot(map[string]any{"amount": amount, "currency": receipt.Currency, "network": "wallet", "state": "confirmed", "recipient": map[string]string{"address": "", "memo": ""}}).Exec(ctx)
}
