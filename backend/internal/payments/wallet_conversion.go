package payments

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/transferattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletrefund"
)

// WalletConversion is an exact USD quote for an accepted historical obligation.
type WalletConversion struct {
	Version     int        `json:"version"`
	AmountMinor string     `json:"amount_minor"`
	Terms       string     `json:"terms"`
	AcceptedAt  *time.Time `json:"accepted_at"`
}

func suitableConversion(ctx context.Context, client *ent.Client, row *ent.MoneyTransfer) (*WalletConversion, bool, error) {
	if walletrefund.IsWallet(row.Currency, row.Network) {
		return nil, false, nil
	}
	var quote WalletConversion
	var original, currency, network string
	err := walletledger.One(ctx, client, "SELECT version,amount_minor,terms,accepted_at,original_amount,currency,network FROM wallet_conversions WHERE transfer_id=? ORDER BY version DESC LIMIT 1", []any{row.ID}, &quote.Version, &quote.AmountMinor, &quote.Terms, &quote.AcceptedAt, &original, &currency, &network)
	var out *WalletConversion
	if err == nil {
		if original == row.Amount && currency == row.Currency && network == row.Network {
			out = &quote
		}
	} else if !errors.Is(err, sql.ErrNoRows) {
		return nil, false, err
	}
	if row.CurrentAttempt != "" || row.State != "recipient_pending" && row.State != "verified" {
		return out, false, nil
	}
	attempted, err := client.TransferAttempt.Query().Where(transferattempt.TransferIDEQ(row.ID), transferattempt.Or(transferattempt.StateNEQ("cutover_unissued"), transferattempt.ProviderIDNotNil(), transferattempt.BatchIDNEQ(""))).Exist(ctx)
	return out, !attempted, err
}

// ConversionProposal fixes the amount and terms for the beneficiary to review.
type ConversionProposal struct {
	Version     int    `json:"version"`
	AmountMinor string `json:"amount_minor"`
	Terms       string `json:"terms"`
}

// ConversionAcceptance identifies the precise quote and amount the beneficiary accepted.
type ConversionAcceptance struct {
	Version      int    `json:"version"`
	QuoteVersion int    `json:"quote_version"`
	AmountMinor  string `json:"amount_minor"`
	Accept       bool   `json:"accept"`
}

// ProposeConversion records a versioned USD quote without crediting funds.
func (s *Store) ProposeConversion(ctx context.Context, p *identity.Principal, id string, input ConversionProposal) (TransferView, error) {
	if _, e := walletledger.Cents(input.AmountMinor); e != nil || !validID(id) || input.Version < 1 || input.Version >= maxVersion || !validText(input.Terms, 20, 2000) {
		return TransferView{}, ErrInvalid
	}
	var out TransferView
	err := s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := tx.MoneyTransfer.Get(ctx, id)
		if e != nil {
			return e
		}
		quote, ok, e := suitableConversion(ctx, tx.Client(), row)
		if e != nil {
			return e
		}
		if !ok || row.Version != input.Version || quote != nil && quote.AcceptedAt != nil {
			return ErrConflict
		}
		if e = s.transferEligible(ctx, tx, row); e != nil {
			return e
		}
		row, e = tx.MoneyTransfer.UpdateOne(row).AddVersion(1).SetUpdatedAt(s.instant()).Save(ctx)
		if e != nil {
			return e
		}
		_, e = tx.ExecContext(ctx, "INSERT INTO wallet_conversions(transfer_id,version,original_amount,currency,network,amount_minor,terms,proposed_by,proposed_at) VALUES (?,?,?,?,?,?,?,?,?)", id, row.Version, row.Amount, row.Currency, row.Network, input.AmountMinor, input.Terms, current.User.ID, s.instant())
		if e != nil {
			return e
		}
		if e = s.transferEvent(ctx, tx, current, row, "wallet_conversion_offered"); e != nil {
			return e
		}
		out, e = transferView(ctx, tx.Client(), row)
		return e
	})
	return out, err
}

// AcceptConversion records the beneficiary’s consent without posting a credit.
func (s *Store) AcceptConversion(ctx context.Context, p *identity.Principal, id string, input ConversionAcceptance) (TransferView, error) {
	if _, e := walletledger.Cents(input.AmountMinor); e != nil || !input.Accept || !validID(id) || input.Version < 1 || input.Version >= maxVersion || input.QuoteVersion < 1 {
		return TransferView{}, ErrInvalid
	}
	var out TransferView
	err := s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		if !current.Session.AuthenticatedAt.Add(identity.RecentTTL).After(s.instant()) {
			return identity.ErrRecent
		}
		row, e := tx.MoneyTransfer.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.UserID != current.User.ID {
			return &ent.NotFoundError{}
		}
		quote, ok, e := suitableConversion(ctx, tx.Client(), row)
		if e != nil {
			return e
		}
		if !ok || row.Version != input.Version || quote == nil || quote.AcceptedAt != nil || quote.Version != input.QuoteVersion || quote.AmountMinor != input.AmountMinor {
			return ErrConflict
		}
		row, e = tx.MoneyTransfer.UpdateOne(row).AddVersion(1).SetUpdatedAt(s.instant()).Save(ctx)
		if e != nil {
			return e
		}
		_, e = tx.ExecContext(ctx, "UPDATE wallet_conversions SET accepted_at=? WHERE transfer_id=? AND version=? AND accepted_at IS NULL", s.instant(), id, quote.Version)
		if e != nil {
			return e
		}
		if e = s.transferEvent(ctx, tx, current, row, "wallet_conversion_accepted"); e != nil {
			return e
		}
		out, e = transferView(ctx, tx.Client(), row)
		return e
	})
	return out, err
}
