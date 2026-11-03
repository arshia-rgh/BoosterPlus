package payments

import (
	"context"
	"encoding/json"
	"errors"
	"math/big"
	"strconv"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/moneytransfer"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletrefund"
)

// RefundApprovalReview is private to staff. The exact restoration is read again
// under the financial mutation fence before approval; no quote enters customer
// records or transfer history, which show only an actual committed credit.
type RefundApprovalReview struct {
	TransferID    string                `json:"transfer_id"`
	Version       int                   `json:"version"`
	Beneficiary   SettlementBeneficiary `json:"beneficiary"`
	AmountMinor   string                `json:"amount_minor"`
	CashMinor     string                `json:"cash_minor"`
	PromoMinor    string                `json:"promo_minor"`
	ReviewToken   string                `json:"review_token"`
	Eligible      bool                  `json:"eligible"`
	BlockedReason string                `json:"blocked_reason"`
}

func (s *Store) refundApprovalReview(ctx context.Context, tx *ent.Tx, row *ent.MoneyTransfer) (RefundApprovalReview, error) {
	out := RefundApprovalReview{TransferID: row.ID, Version: row.Version}
	if row.Kind != "refund" || !walletrefund.IsWallet(row.Currency, row.Network) || row.CurrentAttempt != "" || (row.State != "recipient_pending" && row.State != "verified") {
		return out, ErrConflict
	}
	receipt, err := tx.PaymentReceipt.Get(ctx, row.ReceiptID)
	if err != nil {
		return out, err
	}
	if receipt.OrderID != row.OrderID || receipt.UserID != row.UserID {
		return out, ErrConflict
	}
	if err = s.refundCap(ctx, tx, receipt, new(big.Rat)); err != nil {
		return out, err
	}
	plan, err := walletrefund.Plan(ctx, tx, receipt, row.Amount)
	if errors.Is(err, walletrefund.ErrConflict) || errors.Is(err, walletledger.ErrConflict) {
		return out, ErrConflict
	}
	if err != nil {
		return out, err
	}
	person, err := tx.User.Get(ctx, row.UserID)
	if err != nil {
		return out, err
	}
	out.Beneficiary = SettlementBeneficiary{ID: person.ID, DisplayName: person.DisplayName}
	out.AmountMinor, err = walletrefund.Minor(row.Amount)
	if err != nil {
		return out, ErrConflict
	}
	out.CashMinor, out.PromoMinor = strconv.FormatInt(plan.Cash, 10), strconv.FormatInt(plan.Promo, 10)
	caseRow, err := tx.ServiceCase.Get(ctx, row.CaseID)
	if err != nil {
		return out, err
	}
	if caseRow.OrderID != row.OrderID || caseRow.UserID != row.UserID {
		return out, ErrConflict
	}
	out.Eligible = caseRow.ActiveOrderID != nil && *caseRow.ActiveOrderID == row.OrderID && caseRow.State == "decided"
	if !out.Eligible {
		out.BlockedReason = "case_not_decided"
	}
	reservations, err := tx.MoneyTransfer.Query().Where(moneytransfer.ReceiptIDEQ(receipt.ID), moneytransfer.KindEQ("refund"), moneytransfer.StateNEQ("cancelled")).Order(ent.Asc(moneytransfer.FieldID)).Limit(101).All(ctx)
	if err != nil {
		return out, err
	}
	if len(reservations) > 100 {
		return out, ErrConflict
	}
	type reservation struct {
		ID, Amount, State string
		Version           int
	}
	state := make([]reservation, 0, len(reservations))
	for _, v := range reservations {
		state = append(state, reservation{v.ID, v.Amount, v.State, v.Version})
	}
	raw, err := json.Marshal(struct {
		Transfer, Receipt, Beneficiary, Amount, Case, CaseState string
		Version, CaseVersion                                    int
		Plan                                                    walletledger.RefundFunding
		Reservations                                            []reservation
	}{row.ID, receipt.ID, row.UserID, out.AmountMinor, caseRow.ID, caseRow.State, row.Version, caseRow.Version, plan, state})
	if err != nil {
		return out, err
	}
	out.ReviewToken = s.auth.RequestDigest("refund-source-review-v1", raw)
	return out, nil
}

// RefundApprovalReview returns a staff-only source quote without moving funds.
func (s *Store) RefundApprovalReview(ctx context.Context, p *identity.Principal, id string) (RefundApprovalReview, error) {
	if !validID(id) {
		return RefundApprovalReview{}, ErrInvalid
	}
	var out RefundApprovalReview
	err := s.auth.AuthorizedTransaction(ctx, p, "admin", false, func(tx *ent.Tx, _ *identity.Principal) error {
		row, e := tx.MoneyTransfer.Get(ctx, id)
		if e != nil {
			return e
		}
		out, e = s.refundApprovalReview(ctx, tx, row)
		return e
	})
	return out, err
}

func reviewedRefundMatches(review RefundApprovalReview, input TransferChange) bool {
	return review.Eligible && input.RefundReviewToken != "" && input.RefundReviewToken == review.ReviewToken && input.RefundBeneficiaryID == review.Beneficiary.ID && input.RefundAmountMinor == review.AmountMinor && input.RefundCashMinor == review.CashMinor && input.RefundPromoMinor == review.PromoMinor
}
