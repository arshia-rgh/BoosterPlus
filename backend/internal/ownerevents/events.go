// Package ownerevents queues the owner's alerts inside the transaction of the
// event they report. A rolled-back event sends nothing, and a repeated one is
// told once. Only a database error of the transaction itself is returned, so an
// alert never fails a payment, an order or a sign-up. Package businessalerts
// turns these references into messages.
package ownerevents

import (
	"context"
	"strconv"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
)

// The names of the alert kinds are stored with every alert and every switch:
// never rename one.
const (
	Topup        = "topup"
	Customer     = "customer"
	Order        = "order"
	Paid         = "paid"
	Completed    = "completed"
	Quote        = "quote"
	Review       = "payment_review"
	Refund       = "topup_refund"
	Withdrawal   = "withdrawal"
	Delivery     = "delivery"
	DeliveryLate = "delivery_late"
	Submission   = "submission"
	Case         = "case"
	Pay          = "pay"
	Chat         = "chat"
)

// Ref is all that an alert stores: ids of our own records and a reason code.
// Part is a record inside ID: a payment of a top-up, a message of a chat.
type Ref struct {
	ID     string `json:"id"`
	Part   string `json:"part,omitempty"`
	Reason string `json:"reason,omitempty"`
	// Skip marks what already waited when the bot was turned on: it is stored,
	// so that it is known, and never sent.
	Skip bool `json:"skip,omitempty"`
}

// ToppedUp reports money that a payment put into a customer's wallet.
func ToppedUp(ctx context.Context, tx *ent.Tx, topup string) error {
	return telegram.Queue(ctx, tx, Topup, topup, Ref{ID: topup})
}

// ToppedUpByStaff reports one payment that staff credited by hand.
func ToppedUpByStaff(ctx context.Context, tx *ent.Tx, topup, record string) error {
	return telegram.Queue(ctx, tx, Topup, "staff:"+record, Ref{ID: topup, Part: record, Reason: "staff"})
}

// PaymentReview reports a payment that staff must look at. topup may be empty,
// or the payment request of an order from before the wallet.
func PaymentReview(ctx context.Context, tx *ent.Tx, topup, record, reason string) error {
	key := record
	if key == "" {
		key = topup
	}
	return telegram.Queue(ctx, tx, Review, key+":"+reason, Ref{ID: topup, Part: record, Reason: reason})
}

// PaymentRefunded reports money that the payment provider sent back.
func PaymentRefunded(ctx context.Context, tx *ent.Tx, topup, record string) error {
	return telegram.Queue(ctx, tx, Refund, record, Ref{ID: topup, Part: record})
}

// Ordered reports a new order, or a new quote request for a custom one.
func Ordered(ctx context.Context, tx *ent.Tx, row *ent.Order) error {
	kind := Order
	if row.Kind == order.KindCustom {
		kind = Quote
	}
	return telegram.Queue(ctx, tx, kind, row.ID, Ref{ID: row.ID})
}

// OrderPaid reports an order whose agreement is settled.
func OrderPaid(ctx context.Context, tx *ent.Tx, id string) error {
	return telegram.Queue(ctx, tx, Paid, id, Ref{ID: id})
}

// OrderCompleted reports a finished order.
func OrderCompleted(ctx context.Context, tx *ent.Tx, id string) error {
	return telegram.Queue(ctx, tx, Completed, id, Ref{ID: id})
}

// SignedUp reports a new customer account; with is "google" or "email".
func SignedUp(ctx context.Context, tx *ent.Tx, user, with string) error {
	return telegram.Queue(ctx, tx, Customer, user, Ref{ID: user, Reason: with})
}

// WithdrawalRequested reports money that a customer or a booster waits for.
func WithdrawalRequested(ctx context.Context, tx *ent.Tx, id string) error {
	return telegram.Queue(ctx, tx, Withdrawal, id, Ref{ID: id})
}

// AccountSubmitted reports an account sent for review, again after a question.
func AccountSubmitted(ctx context.Context, tx *ent.Tx, id string, version int, again bool) error {
	data := Ref{ID: id}
	if again {
		data.Reason = "again"
	}
	return telegram.Queue(ctx, tx, Submission, id+":"+strconv.Itoa(version), data)
}

// CaseOpened reports a new service case.
func CaseOpened(ctx context.Context, tx *ent.Tx, id string, staff bool) error {
	data := Ref{ID: id}
	if staff {
		data.Reason = "staff"
	}
	return telegram.Queue(ctx, tx, Case, id, data)
}
