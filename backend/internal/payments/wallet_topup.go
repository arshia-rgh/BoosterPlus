package payments

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"math/big"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownerevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// WalletTopupInput binds a customer request to the funding settings they reviewed.
type WalletTopupInput struct {
	PolicyID        string `json:"policy_id"`
	RequestKey      string `json:"request_key"`
	AmountMinor     string `json:"amount_minor"`
	SettingsVersion int    `json:"settings_version"`
}

// WalletTopup is a funding request and its safe customer-visible state.
type WalletTopup struct {
	PolicyID        string    `json:"policy_id"`
	ID              string    `json:"id"`
	SettingsVersion int       `json:"settings_version"`
	RateMode        string    `json:"rate_mode"`
	FeeMode         string    `json:"fee_mode"`
	RequestKey      string    `json:"request_key"`
	AmountMinor     string    `json:"amount_minor"`
	State           string    `json:"state"`
	CheckoutURL     string    `json:"checkout_url"`
	CreatedAt       time.Time `json:"created_at"`
	// Notice is set only on the customer's own list; staff read the payments.
	Notice *TopupNotice `json:"notice,omitempty"`
}

const topupColumns = "SELECT id,request_key,amount_minor,state,checkout_url,created_at,settings_version,rate_mode,fee_mode,policy_id FROM wallet_topups"

func scanTopup(row scanner) (WalletTopup, error) {
	var x WalletTopup
	err := row.Scan(&x.ID, &x.RequestKey, &x.AmountMinor, &x.State, &x.CheckoutURL, &x.CreatedAt, &x.SettingsVersion, &x.RateMode, &x.FeeMode, &x.PolicyID)
	return x, err
}

// CreateTopup records the immutable amount, funding terms and one invoice job.
func (s *Store) CreateTopup(ctx context.Context, p *identity.Principal, input WalletTopupInput) (WalletTopup, error) {
	amount, err := walletledger.Cents(input.AmountMinor)
	if err != nil || !validID(input.PolicyID) || !validID(input.RequestKey) || input.SettingsVersion < 1 {
		return WalletTopup{}, ErrInvalid
	}
	var out WalletTopup
	err = s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		user := current.User.ID
		prior, e := walletRows(ctx, tx, topupColumns+" WHERE user_id=? AND request_key=?", []any{user, input.RequestKey}, scanTopup)
		if e != nil {
			return e
		}
		if len(prior) > 0 {
			out = prior[0]
			if out.AmountMinor != input.AmountMinor || out.SettingsVersion != input.SettingsVersion || out.PolicyID != input.PolicyID {
				return ErrConflict
			}
			return nil
		}
		policy, e := s.fundingPolicy(ctx, tx.Client())
		if e != nil {
			return e
		}
		if policy == nil {
			return ErrUnavailable
		}
		if policy.ID != input.PolicyID {
			return ErrConflict
		}
		cfg, e := walletSettings(ctx, tx)
		if e != nil {
			return e
		}
		minimum, e := walletledger.Cents(cfg.MinTopupMinor)
		if e != nil {
			return e
		}
		if cfg.Version != input.SettingsVersion {
			return ErrConflict
		}
		if amount < minimum {
			return ErrInvalid
		}
		out = WalletTopup{PolicyID: policy.ID, ID: uuid.NewString(), RequestKey: input.RequestKey, AmountMinor: input.AmountMinor, State: "new", SettingsVersion: cfg.Version, RateMode: cfg.RateMode, FeeMode: cfg.FeeMode, CreatedAt: s.instant()}
		_, e = tx.ExecContext(ctx, "INSERT INTO wallet_topups(id,user_id,request_key,amount_minor,merchant_account,settings_version,fee_mode,rate_mode,state,created_at,policy_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)", out.ID, user, input.RequestKey, input.AmountMinor, s.account, cfg.Version, cfg.FeeMode, cfg.RateMode, out.State, out.CreatedAt, policy.ID)
		if e != nil {
			return e
		}
		return enqueue(ctx, tx, "payments.wallet_invoice", "wallet-invoice:"+out.ID, map[string]string{"topup_id": out.ID})
	})
	return out, err
}

type topupEvidence struct {
	user, account, amount, rate, fee, state, invoice, payment string
	reversed                                                  bool
}

func legacyInvoiceExists(ctx context.Context, tx *ent.Tx, account, id string) (bool, error) {
	return tx.PaymentAttempt.Query().Where(paymentattempt.AccountEQ(account), paymentattempt.InvoiceIDEQ(id)).Exist(ctx)
}
func topupRow(ctx context.Context, db walletledger.DB, id string) (topupEvidence, error) {
	var x topupEvidence
	err := walletledger.One(ctx, db, "SELECT user_id,merchant_account,amount_minor,rate_mode,fee_mode,state,COALESCE(invoice_id,''),COALESCE(credited_payment_id,''),reversal_seen FROM wallet_topups WHERE id=?", []any{id}, &x.user, &x.account, &x.amount, &x.rate, &x.fee, &x.state, &x.invoice, &x.payment, &x.reversed)
	return x, err
}

// WalletInvoiceHandler claims one remote write. A worker crash after claim
// is an uncertain creation. Provider discovery and callbacks repair it with GET.
func (s *Store) WalletInvoiceHandler() jobs.Handler {
	return func(ctx context.Context, job jobs.Job) error {
		var ref struct {
			ID string `json:"topup_id"`
		}
		if err := json.Unmarshal(job.Payload, &ref); err != nil || !validID(ref.ID) {
			return ErrInvalid
		}
		if s.provider == nil || !s.enabled {
			return ErrUnavailable
		}
		var terms topupEvidence
		var claimed bool
		err := s.fenced(ctx, func(tx *ent.Tx) error {
			var e error
			terms, e = topupRow(ctx, tx, ref.ID)
			if e != nil {
				return e
			}
			if terms.account != s.account {
				return ErrUnavailable
			}
			if terms.state == "creating" {
				_, e = tx.ExecContext(ctx, "UPDATE wallet_topups SET state='uncertain' WHERE id=?", ref.ID)
				return e
			}
			if terms.state != "new" {
				return nil
			}
			_, e = tx.ExecContext(ctx, "UPDATE wallet_topups SET state='creating' WHERE id=?", ref.ID)
			claimed = e == nil
			return e
		})
		if err != nil || !claimed {
			return err
		}
		invoice, remoteErr := s.provider.CreateInvoice(ctx, nowpayments.InvoiceRequest{OrderID: ref.ID, AttemptID: ref.ID, AmountMinor: terms.amount, Currency: "USD", WalletTopup: true, FixedRate: terms.rate == "fixed", FeePaidByUser: terms.fee == "customer"})
		return s.fenced(ctx, func(tx *ent.Tx) error {
			row, e := topupRow(ctx, tx, ref.ID)
			if e != nil {
				return e
			}
			if errors.Is(remoteErr, nowpayments.ErrInvoiceTerms) {
				if row.payment != "" {
					if e = walletledger.Freeze(ctx, tx, row.user); e != nil {
						return e
					}
				}
				if _, e = tx.ExecContext(ctx, "UPDATE wallet_topups SET state='terms_review',checkout_url='' WHERE id=?", ref.ID); e == nil {
					e = ownerevents.PaymentReview(ctx, tx, ref.ID, "", "terms")
				}
				return e
			}
			if remoteErr != nil {
				if row.state == "creating" {
					_, e = tx.ExecContext(ctx, "UPDATE wallet_topups SET state='uncertain' WHERE id=?", ref.ID)
				}
				return e
			}
			used, checkErr := legacyInvoiceExists(ctx, tx, row.account, invoice.ID)
			if checkErr != nil {
				return checkErr
			}
			if used {
				if _, e = tx.ExecContext(ctx, "UPDATE wallet_topups SET state='terms_review',checkout_url='' WHERE id=?", ref.ID); e == nil {
					e = ownerevents.PaymentReview(ctx, tx, ref.ID, "", "terms")
				}
				return e
			}
			if row.invoice != "" && row.invoice != invoice.ID {
				return ErrConflict
			}
			if row.state != "creating" && row.state != "uncertain" {
				return nil
			}
			_, e = tx.ExecContext(ctx, "UPDATE wallet_topups SET invoice_id=?,state='awaiting_payment',checkout_url=? WHERE id=?", invoice.ID, invoice.URL, ref.ID)
			return e
		})
	}
}

// Withhold a pay link when authenticated evidence contradicts the funding
// request. A later fully matched observation may still settle the amount.
func holdTopupEvidence(ctx context.Context, tx *ent.Tx, id, issue string) (string, string, string, error) {
	_, err := tx.ExecContext(ctx, "UPDATE wallet_topups SET state='review',checkout_url='' WHERE id=? AND state IN ('creating','uncertain','awaiting_payment','confirming')", id)
	return "exception", issue, id, err
}

// observeTopup is called only after HMAC scheduling and an authenticated GET,
// or authenticated discovery/reconciliation. Each payment record retains all
// raw observations. The ledger and credit reference commit together.
func (s *Store) observeTopup(ctx context.Context, tx *ent.Tx, record *ent.PaymentRecord, p nowpayments.Payment) (string, string, string, error) {
	row, err := topupRow(ctx, tx, p.AttemptID)
	if errors.Is(err, sql.ErrNoRows) {
		return "exception", "unknown_attempt", "", nil
	}
	if err != nil {
		return "", "", "", err
	}
	id := p.AttemptID
	if row.account != record.Account || record.AttemptID != "" && record.AttemptID != id {
		return "exception", "reference_mismatch", record.AttemptID, nil
	}
	taken, err := refundTaken(ctx, tx, record.ID)
	if err != nil {
		return "", "", "", err
	}
	if taken {
		return "closed", "", id, nil // the same refund again: the wallet does not pause twice
	}
	if row.state == "terms_review" {
		return "exception", "invoice_terms_mismatch", id, nil
	}
	if row.state == "new" || row.invoice != "" && row.invoice != p.InvoiceID || !providerPattern.MatchString(p.InvoiceID) {
		return holdTopupEvidence(ctx, tx, id, "invoice_mismatch")
	}
	cents, err := walletledger.Cents(row.amount)
	if err != nil {
		return "", "", "", err
	}
	price, err := p.PriceAmount.Rational()
	if err != nil {
		return "", "", "", err
	}
	if p.PriceCurrency != "usd" || price.Cmp(new(big.Rat).SetFrac64(cents, 100)) != 0 {
		return holdTopupEvidence(ctx, tx, id, "price_mismatch")
	}
	if row.invoice == "" {
		used, e := legacyInvoiceExists(ctx, tx, row.account, p.InvoiceID)
		if e != nil {
			return "", "", "", e
		}
		if used {
			return holdTopupEvidence(ctx, tx, id, "invoice_mismatch")
		}
		if _, err = tx.ExecContext(ctx, "UPDATE wallet_topups SET invoice_id=? WHERE id=?", p.InvoiceID, id); err != nil {
			return "", "", "", err
		}
	}
	credit, err := topupCreditFor(ctx, tx, record.ID)
	if err != nil {
		return "", "", "", err
	}
	extra := row.payment != "" && row.payment != p.ID
	if credit != nil || extra {
		refunded := record.RefundedAt != nil || p.Status == "refunded"
		switch {
		case credit != nil && refunded:
			if err = walletledger.Freeze(ctx, tx, row.user); err != nil {
				return "", "", "", err
			}
			_, err = tx.ExecContext(ctx, "UPDATE wallet_topups SET state='review',checkout_url='' WHERE id=?", id)
			return "exception", "payment_reversed", id, err
		case credit != nil && credit.grown(cents, p):
			return "exception", "funds_review", id, nil
		case credit != nil:
			return "settled", "", id, nil
		case refunded:
			return "closed", "", id, nil // never credited, so nothing to take back
		}
	}
	if extra {
		paid, e := p.ActuallyPaid.Rational()
		if e != nil {
			return "", "", "", e
		}
		if paid.Sign() > 0 {
			return "exception", "duplicate_funds", id, nil
		}
		return "closed", "", id, nil
	}
	if row.reversed || p.Status == "refunded" {
		if row.payment == p.ID {
			if err = walletledger.Freeze(ctx, tx, row.user); err != nil {
				return "", "", "", err
			}
		}
		_, err = tx.ExecContext(ctx, "UPDATE wallet_topups SET reversal_seen=TRUE,state='review',checkout_url='' WHERE id=?", id)
		return "exception", "payment_reversed", id, err
	}
	state, issue := topupDecision(p)
	if worth, known := topupWorth(cents, p); issue == "overpaid" && known && worth <= cents {
		issue = "" // less than a cent extra: nothing to credit
	}
	if row.payment != "" {
		// A pending provider observation cannot reverse a previously credited entry.
		if state == "settled" || state == "confirming" || state == "awaiting_payment" {
			return "settled", issue, id, nil
		}
		return "exception", issue, id, nil
	}
	if state == "settled" {
		if err = walletledger.Credit(ctx, tx, row.user, "topup", id, row.amount, s.instant()); err != nil {
			return "", "", "", err
		}
		if _, err = tx.ExecContext(ctx, "UPDATE wallet_topups SET state='settled',credited_payment_id=?,checkout_url='' WHERE id=?", p.ID, id); err == nil {
			err = ownerevents.ToppedUp(ctx, tx, id)
		}
		return "settled", issue, id, err
	}
	if state == "awaiting_payment" && (row.state == "review" || row.state == "confirming") {
		return row.state, issue, id, nil
	}
	link := ""
	if state == "awaiting_payment" {
		link = "https://nowpayments.io/payment/?iid=" + p.InvoiceID
	}
	_, err = tx.ExecContext(ctx, "UPDATE wallet_topups SET state=?,checkout_url=? WHERE id=?", state, link, id)
	if state == "review" {
		return "exception", issue, id, err
	}
	return state, issue, id, err
}

func topupDecision(p nowpayments.Payment) (state, issue string) {
	received, err := p.ActuallyPaid.Rational()
	if err != nil || received.Sign() < 0 {
		return "review", "invalid_evidence"
	}
	switch p.Status {
	case "waiting", "expired", "failed", "cancelled", "canceled":
		if received.Sign() > 0 {
			return "review", "funds_review"
		}
		// Abandoning one coin choice on a hosted invoice does not cancel it.
		return "awaiting_payment", ""
	case "confirming", "confirmed", "sending":
		return "confirming", ""
	case "partially_paid":
		return "review", "underpaid"
	case "finished":
		expected, err := p.PayAmount.Rational()
		if err != nil || expected.Sign() <= 0 || !codePattern.MatchString(p.PayCurrency) || strings.ContainsAny(p.PayCurrency, "_-") || !codePattern.MatchString(p.Network) {
			return "review", "network_review"
		}
		if received.Cmp(expected) < 0 {
			return "review", "underpaid"
		}
		if received.Cmp(expected) > 0 {
			return "settled", "overpaid"
		}
		return "settled", ""
	default:
		return "review", "invalid_evidence"
	}
}
