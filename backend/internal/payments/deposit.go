package payments

import (
	"context"
	"time"
)

// InvoicePaymentProvider creates a deposit for a persisted invoice. The production
// adapter implements it; legacy hosted invoices do not acquire another deposit.
type InvoicePaymentProvider interface {
	CreateInvoicePayment(context.Context, string, string) (string, error)
}

// Deposit is a verified, time-limited customer instruction, never a receipt.
type Deposit struct {
	PaymentID  string    `json:"payment_id"`
	Address    string    `json:"address"`
	Memo       string    `json:"memo"`
	Amount     string    `json:"amount"`
	Currency   string    `json:"currency"`
	Network    string    `json:"network"`
	ExpiresAt  time.Time `json:"expires_at"`
	CheckedAt  time.Time `json:"checked_at"`
	ValidUntil time.Time `json:"valid_until"`
	QR         string    `json:"qr"`
}
