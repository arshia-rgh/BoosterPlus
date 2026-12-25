package payments

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/json"
	"errors"
	"math/big"
	"strconv"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/manualpayout"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletrefund"
)

func refundAmount(value string) (*big.Rat, error) {
	amount, err := nowpayments.Decimal(value).Rational()
	if err != nil || amount.Sign() <= 0 {
		return nil, ErrInvalid
	}
	return amount, nil
}
func (s *Store) refundCap(ctx context.Context, tx *ent.Tx, receipt *ent.PaymentReceipt, extra *big.Rat) error {
	if receipt.State != "confirmed" {
		return ErrConflict
	}
	received, err := nowpayments.Decimal(receipt.Amount).Rational()
	if err != nil {
		return err
	}
	rows, err := tx.MoneyTransfer.Query().Where(moneytransfer.ReceiptIDEQ(receipt.ID), moneytransfer.StateNEQ("cancelled")).Limit(101).All(ctx)
	if err != nil {
		return err
	}
	if len(rows) > 100 {
		return ErrConflict
	}
	total := new(big.Rat).Set(extra)
	for _, row := range rows {
		amount, e := refundAmount(row.Amount)
		if e != nil {
			return e
		}
		total.Add(total, amount)
	}
	if total.Cmp(received) > 0 {
		return ErrConflict
	}
	return nil
}
func (s *Store) transferEvent(ctx context.Context, tx *ent.Tx, p *identity.Principal, row *ent.MoneyTransfer, action string) error {
	actor := ""
	if p != nil {
		actor = p.User.ID
	}
	recipient, err := decode[nowpayments.Recipient](row.Recipient)
	if err != nil {
		return err
	}
	proof, err := readManualReceipt(ctx, tx.Client(), row.ID)
	if err != nil {
		return err
	}
	credit, settlement, err := transferWalletOutcome(ctx, tx.Client(), row)
	if err != nil {
		return err
	}
	snapshot, err := document(TransferSnapshot{Amount: row.Amount, Currency: row.Currency, Network: row.Network, State: row.State, Recipient: recipient, ManualReceipt: proof, WalletCredit: credit, SellerSettlement: settlement})
	if err != nil {
		return err
	}
	_, err = tx.TransferEvent.Create().SetTransferID(row.ID).SetVersion(row.Version).SetAction(action).SetActorID(actor).SetSnapshot(snapshot).SetCreatedAt(s.instant()).Save(ctx)
	if err != nil {
		return err
	}
	if err = s.audit(ctx, tx, p, row.Kind+"_"+action, row.ID); err != nil {
		return err
	}
	if row.Kind == "seller_payout" {
		return s.sellerEvent(ctx, tx, p, row, action)
	}
	orderRow, err := tx.Order.Get(ctx, row.OrderID)
	if err != nil {
		return err
	}
	eventAction := "refund_updated"
	if row.State == "confirmed" && action == "confirmed" && p == nil {
		eventAction = "refund_confirmed"
	}
	return s.event(ctx, tx, orderRow, orderRow.State, eventAction, "Your refund record has an update. Review its current status and any required action.")
}
func transferView(ctx context.Context, client *ent.Client, row *ent.MoneyTransfer) (TransferView, error) {
	recipient, err := decode[nowpayments.Recipient](row.Recipient)
	if err != nil {
		return TransferView{}, err
	}
	issue := ""
	if row.CurrentAttempt != "" {
		attempt, e := client.TransferAttempt.Get(ctx, row.CurrentAttempt)
		if e != nil {
			return TransferView{}, e
		}
		issue = attempt.Issue
	}
	var agreement *SellerAgreement
	if row.SellerOfferID != nil {
		offer, e := client.SellerOffer.Get(ctx, *row.SellerOfferID)
		if e != nil {
			return TransferView{}, e
		}
		terms, e := decode[resale.SellerTerms](offer.Data)
		if e != nil {
			return TransferView{}, e
		}
		agreement = &SellerAgreement{ID: offer.ID, AcceptedAt: offer.AcceptedAt, Terms: terms}
		effective, applied, effectiveErr := resale.EffectiveTerms(ctx, client, offer)
		if effectiveErr == nil && applied != nil {
			original := terms
			agreement.Terms, agreement.OriginalTerms, agreement.SellerDiscountPercent = effective, &original, applied.Percent
		}
	}
	proof, err := readManualReceipt(ctx, client, row.ID)
	if err != nil {
		return TransferView{}, err
	}
	conversion, eligible, err := suitableConversion(ctx, client, row)
	if err != nil {
		return TransferView{}, err
	}
	credit, settlement, err := transferWalletOutcome(ctx, client, row)
	if err != nil {
		return TransferView{}, err
	}
	return TransferView{BeneficiaryID: row.UserID, WalletCredit: credit, SellerSettlement: settlement, WalletConversion: conversion, MayConvert: eligible, ManualReceipt: proof, SellerAgreement: agreement, ID: row.ID, CaseID: row.CaseID, ReceiptID: row.ReceiptID, OrderID: row.OrderID, Kind: row.Kind, Currency: row.Currency, Network: row.Network, Amount: row.Amount, Terms: row.Terms, State: row.State, Issue: issue, Version: row.Version, Recipient: recipient, RecipientAt: row.RecipientAt, ApprovedAt: row.ApprovedAt, CreatedAt: row.CreatedAt, UpdatedAt: row.UpdatedAt}, nil
}

func transferWalletOutcome(ctx context.Context, client *ent.Client, row *ent.MoneyTransfer) (*TransferWalletCredit, *SellerSettlementSummary, error) {
	var settlement *SellerSettlementSummary
	review, err := sellerSettlementReview(ctx, client, row)
	if err != nil {
		return nil, nil, err
	}
	if review != nil {
		settlement = &review.SellerSettlementSummary
	}
	if row.State != "confirmed" {
		return nil, settlement, nil
	}
	kind, ref := "legacy_"+row.Kind, row.ID
	if walletrefund.IsWallet(row.Currency, row.Network) {
		kind = row.Kind
		if kind == "seller_payout" {
			kind = "seller_proceeds"
			if row.SellerOfferID == nil {
				return nil, nil, ErrConflict
			}
			ref = *row.SellerOfferID
		}
	}
	var cash, promo int64
	var entryID string
	err = walletledger.One(ctx, client, "SELECT id,available_delta,promo_delta FROM wallet_entries WHERE user_id=? AND kind=? AND reference_id=?", []any{row.UserID, kind, ref}, &entryID, &cash, &promo)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, settlement, nil
	}
	if err != nil {
		return nil, nil, err
	}
	return &TransferWalletCredit{EntryID: entryID, AmountMinor: strconv.FormatInt(cash+promo, 10), CashMinor: strconv.FormatInt(cash, 10), PromoMinor: strconv.FormatInt(promo, 10)}, settlement, nil
}

// ProposeRefund reserves an exact receipt-backed amount before any destination or approval.
func (s *Store) ProposeRefund(ctx context.Context, p *identity.Principal, caseID string, input RefundInput) (TransferView, error) {
	amount, err := refundAmount(input.Amount)
	if err != nil || !validID(caseID) || !validID(input.RequestKey) || !validID(input.ReceiptID) || !validText(input.Terms, 20, 2000) {
		return TransferView{}, ErrInvalid
	}
	raw, err := json.Marshal(struct {
		CaseID string
		Input  RefundInput
	}{caseID, input})
	if err != nil {
		return TransferView{}, ErrInvalid
	}
	digest := s.auth.RequestDigest("refund-proposal", raw)
	var result TransferView
	err = s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		record, e := tx.ServiceCase.Get(ctx, caseID)
		if e != nil {
			return e
		}
		existing, e := tx.MoneyTransfer.Get(ctx, input.RequestKey)
		if e != nil && !ent.IsNotFound(e) {
			return e
		}
		if existing != nil {
			if existing.CaseID != caseID || existing.RequestHash != digest {
				return ErrConflict
			}
			result, e = transferView(ctx, tx.Client(), existing)
			return e
		}
		if record.ActiveOrderID == nil || record.State == "closed" {
			return ErrConflict
		}
		receipt, e := tx.PaymentReceipt.Get(ctx, input.ReceiptID)
		if e != nil {
			return e
		}
		if receipt.OrderID != record.OrderID || receipt.UserID != record.UserID {
			return identity.ErrForbidden
		}
		account := "wallet"
		if walletrefund.IsWallet(receipt.Currency, receipt.Network) {
			if _, e = walletrefund.Minor(input.Amount); e != nil {
				return ErrInvalid
			}
		} else {
			source, readErr := tx.PaymentRecord.Get(ctx, receipt.RecordID)
			if readErr != nil {
				return readErr
			}
			if source.Account != s.account {
				return ErrUnavailable
			}
			account = source.Account
		}
		if e = s.refundCap(ctx, tx, receipt, amount); e != nil {
			return e
		}
		row, e := tx.MoneyTransfer.Create().SetID(input.RequestKey).SetRequestHash(digest).SetKind("refund").SetCaseID(caseID).SetReceiptID(receipt.ID).SetOrderID(receipt.OrderID).SetUserID(receipt.UserID).SetAccount(account).SetCurrency(receipt.Currency).SetNetwork(receipt.Network).SetAmount(input.Amount).SetTerms(input.Terms).SetRecipient(map[string]any{}).SetCreatedAt(s.instant()).SetUpdatedAt(s.instant()).Save(ctx)
		if e != nil {
			return e
		}
		if e = s.transferEvent(ctx, tx, current, row, "proposed"); e != nil {
			return e
		}
		result, e = transferView(ctx, tx.Client(), row)
		return e
	})
	return result, err
}

// Transfers exposes direct refunds only to the beneficiary and the finance staff boundary.
func (s *Store) Transfers(ctx context.Context, p *identity.Principal, id string, admin bool) ([]TransferView, error) {
	result := []TransferView{}
	if _, err := owned(ctx, s.client, p, id, admin); err != nil {
		return result, err
	}
	rows, err := s.client.MoneyTransfer.Query().Where(moneytransfer.OrderIDEQ(id)).Order(ent.Desc(moneytransfer.FieldCreatedAt), ent.Desc(moneytransfer.FieldID)).Limit(100).All(ctx)
	if err != nil {
		return result, err
	}
	for _, row := range rows {
		view, e := transferView(ctx, s.client, row)
		if e != nil {
			return result, e
		}
		result = append(result, view)
	}
	return result, nil
}

// ApproveRefund authorizes the precise customer-confirmed recipient and amount once.
func (s *Store) ApproveRefund(ctx context.Context, p *identity.Principal, id string, input TransferChange) (TransferView, error) {
	return s.approveFinancialRecord(ctx, p, id, "refund", input)
}

// ApproveSellerPayout rechecks accepted seller terms and due conditions before each exact approval.
func (s *Store) ApproveSellerPayout(ctx context.Context, p *identity.Principal, id string, input TransferChange) (TransferView, error) {
	return s.approveFinancialRecord(ctx, p, id, "seller_payout", input)
}

// Wallet credits are final on approval. Legacy transfers retain their original
// authorization and provider evidence under their accepted agreements.
func (s *Store) approveFinancialRecord(ctx context.Context, p *identity.Principal, id, kind string, input TransferChange) (TransferView, error) {
	if err := identity.Require(p, "admin"); err != nil {
		return TransferView{}, err
	}
	if !validID(id) || input.Version < 1 || input.Version >= maxVersion || !validText(input.Reason, 10, 2000) || input.Code != "" {
		return TransferView{}, ErrInvalid
	}
	var result TransferView
	err := s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := tx.MoneyTransfer.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Kind != kind || row.Version != input.Version || row.CurrentAttempt != "" || row.State != "recipient_pending" && row.State != "verified" {
			return ErrConflict
		}
		wallet := walletrefund.IsWallet(row.Currency, row.Network)
		metadata := walletledger.Metadata{ActorID: current.User.ID, Reason: input.Reason, Context: map[string]string{"order_id": row.OrderID, "transfer_id": row.ID, "actor_role": current.User.Role}}

		if e = s.transferEligible(ctx, tx, row); e != nil {
			return e
		}
		// Both seller credits below turn a buyer's order into cash.
		credit, e := sellerCredit(ctx, tx.Client(), row)
		if e != nil {
			return e
		}
		if credit != nil && identity.Require(current, "owner") != nil {
			return identity.ErrForbidden
		}
		switch {
		case !wallet:
			quote, ok, readErr := suitableConversion(ctx, tx.Client(), row)
			if readErr != nil {
				return readErr
			}
			if !ok || quote == nil || quote.AcceptedAt == nil {
				return ErrConflict
			}
			amount := quote.AmountMinor
			if kind == "seller_payout" {
				amount, e = reviewedSellerAmount(ctx, tx.Client(), row, input, amount)
				if e != nil {
					return e
				}
			}
			if e = walletledger.CreditRecorded(ctx, tx, row.UserID, "legacy_"+kind, id, amount, metadata, s.instant()); e != nil {
				return e
			}
		case kind == "refund":
			if _, e = walletledger.Lock(ctx, tx, row.UserID); e != nil {
				return e
			}
			review, reviewErr := s.refundApprovalReview(ctx, tx, row)
			if reviewErr != nil {
				return reviewErr
			}
			if !reviewedRefundMatches(review, input) {
				return ErrConflict
			}
			receipt, readErr := tx.PaymentReceipt.Get(ctx, row.ReceiptID)
			if readErr != nil {
				return readErr
			}
			if receipt.UserID != row.UserID || receipt.OrderID != row.OrderID {
				return ErrConflict
			}
			if e = walletrefund.Post(ctx, tx, receipt, id, row.Amount, s.instant(), metadata); e != nil {
				return e
			}
		default:
			amount, amountErr := walletrefund.Minor(row.Amount)
			if amountErr != nil {
				return ErrConflict
			}
			amount, e = reviewedSellerAmount(ctx, tx.Client(), row, input, amount)
			if e != nil {
				return e
			}
			if e = walletledger.CreditRecorded(ctx, tx, row.UserID, "seller_proceeds", *row.SellerOfferID, amount, metadata, s.instant()); e != nil {
				return e
			}
		}
		row, e = tx.MoneyTransfer.UpdateOne(row).AddVersion(1).SetState("confirmed").SetApprovedBy(current.User.ID).SetApprovedAt(s.instant()).SetUpdatedAt(s.instant()).Save(ctx)
		if e != nil {
			return e
		}
		if e = s.transferEvent(ctx, tx, current, row, "wallet_credited"); e != nil {
			return e
		}
		if e = s.transferReason(ctx, tx, current, row, input.Reason); e != nil {
			return e
		}
		if result, e = transferView(ctx, tx.Client(), row); e != nil {
			return e
		}
		result.CreditFunding, e = sellerCredit(ctx, tx.Client(), row)
		return e
	})
	return result, err
}

func (s *Store) transferReason(ctx context.Context, tx *ent.Tx, p *identity.Principal, row *ent.MoneyTransfer, reason string) error {
	_, err := tx.AuthAudit.Create().SetID(rand.Text()).SetActorID(p.User.ID).SetAction("payments.refund_reason").SetTargetID(row.ID).SetMetadata(map[string]string{"reason": reason}).SetCreatedAt(s.instant()).Save(ctx)
	return err
}

func readManualReceipt(ctx context.Context, client *ent.Client, id string) (*ManualPayoutReceipt, error) {
	row, err := client.ManualPayout.Query().Where(manualpayout.TransferIDEQ(id)).Only(ctx)
	if ent.IsNotFound(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return manualReceipt(row), nil
}
