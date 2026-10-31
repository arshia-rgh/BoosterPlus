package fazercards

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"time"
	"unicode"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// Account is private onboarding evidence, not a customer or public HTTP view.
// The current API does not supply an immutable account identifier.
type Account struct {
	Login              string `json:"login"`
	CreatedAt          string `json:"createdAt"`
	Plan               string `json:"plan"`
	PlanExpiresAt      string `json:"planExpiresAt"`
	SubscriptionActive *bool  `json:"subscriptionActive"`
}

// Fingerprint detects a change to the observed account subject. It is not proof
// that the upstream login is immutable; purchasing needs a qualified identity.
func (a Account) Fingerprint() (string, error) {
	if !plain(a.Login, 1, 240) {
		return "", ErrEvidence
	}
	for _, ch := range a.Login {
		if unicode.IsControl(ch) {
			return "", ErrEvidence
		}
	}
	if _, err := time.Parse(time.RFC3339Nano, a.CreatedAt); err != nil {
		return "", ErrEvidence
	}
	// Timestamp spelling is pinned literally: a change requires explicit review.
	raw, err := json.Marshal([]string{"fazercards-account-pin-v1", "https://api.fzr.cards", a.Login, a.CreatedAt})
	if err != nil {
		return "", ErrEvidence
	}
	defer clear(raw)
	sum := sha256.Sum256(raw)
	return hex.EncodeToString(sum[:]), nil
}

// VerifyAccount enforces an explicitly enrolled read-only continuity pin. A
// mismatch cannot silently enroll new credentials into an existing catalog.
func (c *Client) VerifyAccount(ctx context.Context, expected string) error {
	if len(expected) != 64 {
		return ErrInvalid
	}
	if _, err := hex.DecodeString(expected); err != nil {
		return ErrInvalid
	}
	account, err := c.checkAccount(ctx)
	if err != nil {
		return err
	}
	pin, err := account.Fingerprint()
	if err != nil || pin != expected {
		return ErrEvidence
	}
	return nil
}

func (c *Client) verifyEnrolledAccount(ctx context.Context) error {
	return c.VerifyAccount(ctx, c.accountPin)
}

// Account reads the current identity without changing its plan or auto-renewal.
func (c *Client) Account(ctx context.Context) (Account, error) {
	var account Account
	if err := c.read(ctx, "/me", nil, &account); err != nil {
		return Account{}, err
	}
	if _, err := account.Fingerprint(); err != nil || account.SubscriptionActive == nil || !plain(account.Plan, 1, 32) {
		return Account{}, ErrEvidence
	}
	if _, err := time.Parse(time.RFC3339Nano, account.PlanExpiresAt); err != nil {
		return Account{}, ErrEvidence
	}
	return account, nil
}

// Subscription separates paid/trial expiry from permission to buy in PLAYORA.
type Subscription struct {
	Plan      string `json:"plan"`
	ExpiresAt string `json:"planExpiresAt"`
	Active    *bool  `json:"subscriptionActive"`
	AutoRenew *bool  `json:"planAutoRenew"`
	Currency  string `json:"currency"`
}

// Subscription reads account-specific access; the Gold trial may be named trial.
func (c *Client) Subscription(ctx context.Context) (Subscription, error) {
	if err := c.verifyEnrolledAccount(ctx); err != nil {
		return Subscription{}, err
	}
	var subscription Subscription
	if err := c.read(ctx, "/subscription", nil, &subscription); err != nil {
		return Subscription{}, err
	}
	if subscription.Currency != "USD" || subscription.Active == nil || subscription.AutoRenew == nil || !plain(subscription.Plan, 1, 32) {
		return Subscription{}, ErrEvidence
	}
	if _, err := time.Parse(time.RFC3339Nano, subscription.ExpiresAt); err != nil {
		return Subscription{}, ErrEvidence
	}
	return subscription, nil
}

// Balance is a read-only supplier balance, never a customer wallet.
func (c *Client) Balance(ctx context.Context) (suppliers.Decimal, error) {
	if err := c.verifyEnrolledAccount(ctx); err != nil {
		return "", err
	}
	var value struct {
		Balance  suppliers.Decimal `json:"balance"`
		Currency string            `json:"currency"`
	}
	if err := c.read(ctx, "/balance", nil, &value); err != nil {
		return "", err
	}
	if _, err := value.Balance.Rational(); err != nil || value.Currency != "USD" {
		return "", ErrEvidence
	}
	return value.Balance, nil
}

// verifyPurchaseAccount reads current account authority before a purchase quote
// or create. The provider's explicit status is authoritative; network failures
// never become evidence of inactivity. Catalog and existing-order GETs keep
// using identity-only verification so expiry cannot suppress reconciliation.
// Only background checks may share a recent read; creates always read fresh.
func (c *Client) verifyPurchaseAccount(ctx context.Context) error {
	if len(c.accountPin) != 64 {
		return ErrInvalid
	}
	account, err := c.checkAccount(ctx)
	if err != nil {
		return err
	}
	pin, err := account.Fingerprint()
	if err != nil || pin != c.accountPin {
		return ErrEvidence
	}
	if !*account.SubscriptionActive {
		return ErrSubscriptionInactive
	}
	return nil
}
