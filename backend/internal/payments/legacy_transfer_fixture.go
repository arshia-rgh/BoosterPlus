//go:build integration

package payments

import (
	"context"
	"encoding/json"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/manualpayout"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletrefund"
)

// SeedLegacyApproval builds a pre-cutover transfer for reconciliation tests.
// No application route registers an outgoing transfer approval.
func (s *Store) SeedLegacyApproval(ctx context.Context, p *identity.Principal, id, kind string, input TransferChange) (TransferView, error) {
	return s.approveTransfer(ctx, p, id, kind, input)
}

// ConfirmRecipient invalidates old verification whenever the beneficiary supplies new routing data.
func (s *Store) ConfirmRecipient(ctx context.Context, p *identity.Principal, id string, input RecipientInput) (TransferView, error) {
	return s.confirmRecipient(ctx, p, id, "refund", input)
}

// ConfirmSellerRecipient keeps payout routing consent separate from refunds.
func (s *Store) ConfirmSellerRecipient(ctx context.Context, p *identity.Principal, id string, input RecipientInput) (TransferView, error) {
	return s.confirmRecipient(ctx, p, id, "seller_payout", input)
}
func (s *Store) confirmRecipient(ctx context.Context, p *identity.Principal, id, kind string, input RecipientInput) (TransferView, error) {
	recipient := nowpayments.Recipient{Address: input.Address, Memo: input.Memo}
	if !validID(id) || input.Version < 1 || input.Version >= maxVersion || !input.Accept || !nowpayments.ValidRecipient(recipient) {
		return TransferView{}, ErrInvalid
	}
	data, err := document(recipient)
	if err != nil {
		return TransferView{}, err
	}
	var result TransferView
	err = s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		if !current.Session.AuthenticatedAt.Add(identity.RecentTTL).After(s.instant()) {
			return identity.ErrRecent
		}
		row, e := tx.MoneyTransfer.Query().Where(moneytransfer.IDEQ(id), moneytransfer.UserIDEQ(current.User.ID), moneytransfer.KindEQ(kind)).Only(ctx)
		if e != nil {
			return e
		}
		if walletrefund.IsWallet(row.Currency, row.Network) || row.Version != input.Version || row.State != "recipient_pending" && row.State != "verified" {
			return ErrConflict
		}
		row, e = tx.MoneyTransfer.UpdateOneID(id).AddVersion(1).SetRecipient(data).SetRecipientAt(s.instant()).SetState("verified").SetApprovedBy("").ClearApprovedAt().SetUpdatedAt(s.instant()).Save(ctx)
		if e != nil {
			return e
		}
		if e = s.transferEvent(ctx, tx, current, row, "recipient_confirmed"); e != nil {
			return e
		}
		result, e = transferView(ctx, tx.Client(), row)
		return e
	})
	return result, err
}

func (s *Store) approveTransfer(ctx context.Context, p *identity.Principal, id, kind string, input TransferChange) (TransferView, error) {
	if !validID(id) || input.Version < 1 || input.Version >= maxVersion || !validText(input.Reason, 10, 2000) || input.Code != "" {
		return TransferView{}, ErrInvalid
	}
	if !s.outgoingEnabled || s.outgoing == nil {
		return TransferView{}, ErrUnavailable
	}
	var result TransferView
	err := s.auth.AuthorizedTransaction(ctx, p, "owner", true, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := tx.MoneyTransfer.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Kind != kind || row.Account != s.account || row.Version != input.Version || (row.State != "verified" && row.State != "failed") || row.RecipientAt == nil {
			return ErrConflict
		}
		if e = s.transferEligible(ctx, tx, row); e != nil {
			return e
		}
		if row.State == "failed" {
			previous, readErr := tx.TransferAttempt.Get(ctx, row.CurrentAttempt)
			if readErr != nil {
				return readErr
			}
			if e = s.failedTransferEvidence(ctx, tx, row, previous); e != nil {
				return e
			}
			if _, e = tx.TransferAttempt.UpdateOneID(previous.ID).ClearActiveTransferID().Save(ctx); e != nil {
				return e
			}
		}
		if e = s.previousTransfersFailed(ctx, tx, row); e != nil {
			return e
		}
		attempt, e := tx.TransferAttempt.Create().SetTransferID(id).SetActiveTransferID(id).SetAccount(s.account).SetRecipient(row.Recipient).SetData(map[string]any{}).SetCheckedAt(s.instant().Add(-time.Hour)).SetCreatedAt(s.instant()).SetUpdatedAt(s.instant()).Save(ctx)
		if e != nil {
			return e
		}
		row, e = tx.MoneyTransfer.UpdateOneID(id).AddVersion(1).SetState("approved").SetApprovedBy(current.User.ID).SetApprovedAt(s.instant()).SetCurrentAttempt(attempt.ID).SetUpdatedAt(s.instant()).Save(ctx)
		if e != nil {
			return e
		}
		if e = s.transferEvent(ctx, tx, current, row, "approved"); e != nil {
			return e
		}
		if e = s.transferReason(ctx, tx, current, row, input.Reason); e != nil {
			return e
		}
		jobKind := "payments.refund"
		if kind == "seller_payout" {
			jobKind = "payments.payout"
		}
		if e = enqueue(ctx, tx, jobKind, "refund-initiate:"+attempt.ID, map[string]string{"attempt_id": attempt.ID}); e != nil {
			return e
		}
		result, e = transferView(ctx, tx.Client(), row)
		return e
	})
	return result, err
}

// RecordManualSellerPayout preserves immutable terms, eligibility and one receipt.
// Staff attest completion; this operation does not call a provider or verify a chain.
func (s *Store) RecordManualSellerPayout(ctx context.Context, p *identity.Principal, id string, input ManualPayoutInput) (TransferView, error) {
	hash, valid := manualHash(input.Network, input.TransactionHash)
	if !validID(id) || !validID(input.RequestKey) || input.Version < 1 || input.Version >= maxVersion || !valid || !input.Confirm || !validText(input.Reason, 10, 2000) || input.CompletedAt.IsZero() || input.CompletedAt.After(s.instant()) {
		return TransferView{}, ErrInvalid
	}
	input.TransactionHash = hash
	input.CompletedAt = input.CompletedAt.UTC().Truncate(time.Microsecond)
	raw, err := json.Marshal(input)
	if err != nil {
		return TransferView{}, ErrInvalid
	}
	digest := s.auth.RequestDigest("manual-seller-payout:"+id, raw)
	var result TransferView
	err = s.auth.AuthorizedTransaction(ctx, p, "owner", true, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := tx.MoneyTransfer.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Kind != "seller_payout" || row.Account != s.account {
			return ErrConflict
		}
		existing, e := tx.ManualPayout.Get(ctx, input.RequestKey)
		if e != nil && !ent.IsNotFound(e) {
			return e
		}
		if existing != nil {
			if existing.TransferID != id || existing.RequestHash != digest || row.State != "confirmed" {
				return ErrConflict
			}
			result, e = transferView(ctx, tx.Client(), row)
			return e
		}
		available, e := s.manualRecording(ctx, tx, row)
		if e != nil {
			return e
		}
		if !available.Available || row.Version != input.Version || row.Amount != input.Amount || row.Currency != input.Currency || row.Network != input.Network {
			return ErrConflict
		}
		recipient, e := decode[nowpayments.Recipient](row.Recipient)
		if e != nil {
			return e
		}
		due, e := s.sellerEligible(ctx, tx, row)
		if e != nil {
			return e
		}
		if recipient != input.Recipient || !nowpayments.ValidRecipient(recipient) || input.CompletedAt.Before(*row.RecipientAt) || input.CompletedAt.Before(due) {
			return ErrConflict
		}
		used, e := tx.ManualPayout.Query().Where(manualpayout.NetworkEQ(row.Network), manualpayout.TransactionHashEQ(hash)).Exist(ctx)
		if e != nil {
			return e
		}
		if used {
			return ErrConflict
		}
		snapshot, e := document(TransferSnapshot{Amount: row.Amount, Currency: row.Currency, Network: row.Network, State: "confirmed", Recipient: recipient})
		if e != nil {
			return e
		}
		if _, e = tx.ManualPayout.Create().SetID(input.RequestKey).SetTransferID(id).SetRequestHash(digest).SetNetwork(row.Network).SetTransactionHash(hash).SetSnapshot(snapshot).SetRecordedBy(current.User.ID).SetReason(input.Reason).SetCompletedAt(input.CompletedAt).SetCreatedAt(s.instant()).Save(ctx); e != nil {
			return e
		}
		row, e = tx.MoneyTransfer.UpdateOneID(id).AddVersion(1).SetState("confirmed").SetApprovedBy(current.User.ID).SetApprovedAt(s.instant()).SetUpdatedAt(s.instant()).Save(ctx)
		if e != nil {
			return e
		}
		if e = s.transferEvent(ctx, tx, current, row, "manual_confirmed"); e != nil {
			return e
		}
		result, e = transferView(ctx, tx.Client(), row)
		return e
	})
	return result, err
}
