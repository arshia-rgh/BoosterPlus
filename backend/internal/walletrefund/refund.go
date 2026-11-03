// Package walletrefund posts explicit, receipt-backed decisions in the caller's transaction.
package walletrefund

import (
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"errors"
	"math/big"
	"strconv"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentallocation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/transferevent"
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
	err = walletledger.One(ctx, tx, "SELECT -(available_delta+promo_delta) FROM wallet_entries WHERE id=? AND reference_id=? AND user_id=? AND kind='purchase' AND order_id=?", []any{receipt.RecordID, receipt.OrderID, receipt.UserID, receipt.OrderID}, &paid)
	if errors.Is(err, sql.ErrNoRows) || err == nil && paid != a.AmountMinor {
		return nil, ErrConflict
	}
	if err != nil {
		return nil, err
	}
	return a, nil
}

// Post credits only the named owner of an allocated wallet receipt.
func Post(ctx context.Context, tx *ent.Tx, receipt *ent.PaymentReceipt, id, amount string, at time.Time, metadata ...walletledger.Metadata) error {
	a, err := allocation(ctx, tx, receipt)
	if err != nil {
		return err
	}
	cents, err := Minor(amount)
	if err != nil {
		return err
	}
	return walletledger.RefundOrder(ctx, tx, receipt.UserID, receipt.OrderID, id, cents, a.AmountMinor, at, metadata...)
}

// Plan verifies the original receipt allocation before quoting its exact cash
// and restricted-credit restoration. It never posts a movement or reservation.
func Plan(ctx context.Context, tx *ent.Tx, receipt *ent.PaymentReceipt, amount string) (walletledger.RefundFunding, error) {
	a, err := allocation(ctx, tx, receipt)
	if err != nil {
		return walletledger.RefundFunding{}, err
	}
	cents, err := Minor(amount)
	if err != nil {
		return walletledger.RefundFunding{}, err
	}
	return walletledger.PlanRefund(ctx, tx, receipt.UserID, receipt.OrderID, cents, a.AmountMinor)
}

// ShopDecision identifies the beneficiary, remaining refundable cents and the
// credit (if any) made specifically with the staff failure decision.
type ShopDecision struct {
	LastRefundEntryID   string     `json:"last_refund_entry_id,omitempty"`
	UserID              string     `json:"user_id"`
	RemainingMinor      string     `json:"remaining_minor"`
	CreditedMinor       string     `json:"credited_minor"`
	TotalRefundedMinor  string     `json:"total_refunded_minor"`
	RefundedCashMinor   string     `json:"refunded_cash_minor"`
	RefundedPromoMinor  string     `json:"refunded_promo_minor"`
	RemainingCashMinor  string     `json:"remaining_cash_minor"`
	RemainingPromoMinor string     `json:"remaining_promo_minor"`
	FinancialStatus     string     `json:"financial_status"`
	ReviewToken         string     `json:"review_token,omitempty"`
	LastRefundAt        *time.Time `json:"last_refund_at"`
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
	out := &ShopDecision{UserID: order.UserID, CreditedMinor: "0", TotalRefundedMinor: "0", RefundedCashMinor: "0", RefundedPromoMinor: "0", RemainingCashMinor: "0", RemainingPromoMinor: "0", FinancialStatus: "none"}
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
			later, readErr := tx.TransferEvent.Query().Where(transferevent.TransferIDEQ(row.ID), transferevent.ActionEQ("shop_refund_after_failure")).Exist(ctx)
			if readErr != nil {
				return nil, readErr
			}
			if !later {
				out.CreditedMinor = cents
			}
		}
	}
	if remaining.Sign() < 0 {
		return nil, ErrConflict
	}
	out.RemainingMinor = remaining.String()
	var cash, promo int64
	var last sql.NullTime
	if err = walletledger.One(ctx, tx, "SELECT COALESCE(SUM(available_delta),0),COALESCE(SUM(promo_delta),0),MAX(created_at) FROM wallet_entries WHERE order_id=? AND user_id=? AND kind='refund'", []any{order.ID, order.UserID}, &cash, &promo, &last); err != nil {
		return nil, err
	}
	out.RefundedCashMinor, out.RefundedPromoMinor, out.TotalRefundedMinor = strconv.FormatInt(cash, 10), strconv.FormatInt(promo, 10), strconv.FormatInt(cash+promo, 10)
	if last.Valid {
		out.LastRefundAt = &last.Time
		if err = walletledger.One(ctx, tx, "SELECT id FROM wallet_entries WHERE order_id=? AND user_id=? AND kind='refund' ORDER BY created_at DESC,id DESC LIMIT 1", []any{order.ID, order.UserID}, &out.LastRefundEntryID); err != nil {
			return nil, err
		}
	}
	if cash+promo > 0 {
		out.FinancialStatus = "partial"
		if out.TotalRefundedMinor == a.AmountMinor {
			out.FinancialStatus = "full"
		}
	}
	if remaining.Sign() > 0 {
		plan, planErr := walletledger.PlanRefund(ctx, tx, order.UserID, order.ID, out.RemainingMinor, a.AmountMinor)
		if planErr != nil {
			return nil, planErr
		}
		out.RemainingCashMinor, out.RemainingPromoMinor = strconv.FormatInt(plan.Cash, 10), strconv.FormatInt(plan.Promo, 10)
	}
	sum := sha256.Sum256([]byte(strings.Join([]string{"shop-refund-v1", order.ID, receipt.ID, order.UserID, strconv.Itoa(order.Version), out.RemainingMinor, out.RemainingCashMinor, out.RemainingPromoMinor, out.TotalRefundedMinor}, "|")))
	out.ReviewToken = hex.EncodeToString(sum[:])
	return out, nil
}

// FailShop credits only the exact remaining amount explicitly reviewed by staff.
func FailShop(ctx context.Context, tx *ent.Tx, order *ent.Order, id, actor, reason, reviewed string, at time.Time, reviewedToken ...string) error {
	quote, err := ShopQuote(ctx, tx, order)
	if err != nil {
		return err
	}
	if quote == nil || quote.RemainingMinor != reviewed || quote.RemainingMinor == "0" || quote.CreditedMinor != "0" {
		return ErrConflict
	}
	if len(reviewedToken) != 1 || reviewedToken[0] != quote.ReviewToken {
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
	if err = Post(ctx, tx, receipt, id, amount, at, walletledger.Metadata{ActorID: actor, Reason: reason, Context: map[string]string{"order_id": order.ID, "transfer_id": id}}); err != nil {
		return err
	}
	transfer, err := tx.MoneyTransfer.Create().SetID(id).SetRequestHash(id).SetKind("refund").SetOrderID(order.ID).SetReceiptID(receipt.ID).SetCaseID("").SetUserID(order.UserID).SetAccount("wallet").SetCurrency(receipt.Currency).SetNetwork("wallet").SetAmount(amount).SetTerms(reason).SetRecipient(map[string]any{}).SetApprovedBy(actor).SetApprovedAt(at).SetState("confirmed").SetCreatedAt(at).SetUpdatedAt(at).Save(ctx)
	if err != nil {
		return err
	}
	var entryID, cash, promo string
	if err = walletledger.One(ctx, tx, "SELECT id,available_delta,promo_delta FROM wallet_entries WHERE user_id=? AND kind='refund' AND reference_id=?", []any{order.UserID, id}, &entryID, &cash, &promo); err != nil {
		return err
	}
	return tx.TransferEvent.Create().SetTransferID(id).SetVersion(transfer.Version).SetAction("wallet_credited").SetActorID(actor).SetCreatedAt(at).SetSnapshot(map[string]any{"amount": amount, "currency": receipt.Currency, "network": "wallet", "state": "confirmed", "recipient": map[string]string{"address": "", "memo": ""}, "wallet_credit": map[string]string{"entry_id": entryID, "amount_minor": reviewed, "cash_minor": cash, "promo_minor": promo}}).Exec(ctx)
}
