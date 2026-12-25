package payments

import (
	"context"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// OutgoingProvider is separate from checkout activation: pausing sales must not erase refund history.
type OutgoingProvider interface {
	CheckRecipient(context.Context, string, nowpayments.Recipient) error
	CreatePayout(context.Context, nowpayments.PayoutRequest) (nowpayments.Payout, error)
	VerifyPayout(context.Context, string, string) error
	GetPayout(context.Context, string) (nowpayments.Payout, error)
	ListPayouts(context.Context, int) (nowpayments.PayoutPage, error)
}

// ConfigureOutgoing is called during construction before workers or HTTP serving begin.
func (s *Store) ConfigureOutgoing(provider OutgoingProvider, enabled bool) *Store {
	s.outgoing = provider
	s.outgoingEnabled = enabled
	return s
}

// RefundInput proposes a bounded exact amount from one confirmed receipt.
type RefundInput struct {
	RequestKey string `json:"request_key"`
	ReceiptID  string `json:"receipt_id"`
	Amount     string `json:"amount"`
	Terms      string `json:"terms"`
}

// RecipientInput is accepted only from the receipt owner with recent primary authentication.
type RecipientInput struct {
	Version int    `json:"version"`
	Address string `json:"address"`
	Memo    string `json:"memo"`
	Accept  bool   `json:"accept"`
}

// TransferChange authorizes a specific immutable revision; the provider code is ephemeral.
type TransferChange struct {
	RefundReviewToken   string `json:"refund_review_token,omitempty"`
	RefundBeneficiaryID string `json:"refund_beneficiary_id,omitempty"`
	RefundAmountMinor   string `json:"refund_amount_minor,omitempty"`
	RefundCashMinor     string `json:"refund_cash_minor,omitempty"`
	RefundPromoMinor    string `json:"refund_promo_minor,omitempty"`
	Version             int    `json:"version"`
	Reason              string `json:"reason"`
	Code                string `json:"code"`
	SettlementID        string `json:"settlement_id,omitempty"`
	PayableMinor        string `json:"payable_minor,omitempty"`
}

// TransferWalletCredit reports the actual posted sources, not the original obligation.
type TransferWalletCredit struct {
	EntryID     string `json:"entry_id"`
	AmountMinor string `json:"amount_minor"`
	CashMinor   string `json:"cash_minor"`
	PromoMinor  string `json:"promo_minor"`
}

// SellerAgreement preserves the accepted per-offer model, fees and due conditions.
type SellerAgreement struct {
	ID         string             `json:"id"`
	AcceptedAt *time.Time         `json:"accepted_at"`
	Terms      resale.SellerTerms `json:"terms"`
	// OriginalTerms is present when an approved seller discount changed the payout.
	OriginalTerms *resale.SellerTerms `json:"original_terms,omitempty"`
	// SellerDiscountPercent is the approved seller discount the sale used.
	SellerDiscountPercent int `json:"seller_discount_percent,omitempty"`
}

// TransferView is private to the beneficiary and authorized finance staff.
type TransferView struct {
	BeneficiaryID    string                   `json:"beneficiary_id"`
	SellerSettlement *SellerSettlementSummary `json:"seller_settlement,omitempty"`
	WalletCredit     *TransferWalletCredit    `json:"wallet_credit,omitempty"`
	WalletConversion *WalletConversion        `json:"wallet_conversion,omitempty"`
	MayConvert       bool                     `json:"may_convert"`
	ManualReceipt    *ManualPayoutReceipt     `json:"manual_receipt,omitempty"`
	ManualRecording  *ManualRecording         `json:"manual_recording,omitempty"`
	SellerAgreement  *SellerAgreement         `json:"seller_agreement,omitempty"`
	ID               string                   `json:"id"`
	CaseID           string                   `json:"case_id"`
	ReceiptID        string                   `json:"receipt_id"`
	OrderID          string                   `json:"order_id"`
	Kind             string                   `json:"kind"`
	Currency         string                   `json:"currency"`
	Network          string                   `json:"network"`
	Amount           string                   `json:"amount"`
	Terms            string                   `json:"terms"`
	State            string                   `json:"state"`
	Issue            string                   `json:"issue"`
	Version          int                      `json:"version"`
	Recipient        nowpayments.Recipient    `json:"recipient"`
	RecipientAt      *time.Time               `json:"recipient_at"`
	ApprovedAt       *time.Time               `json:"approved_at"`
	CreatedAt        time.Time                `json:"created_at"`
	UpdatedAt        time.Time                `json:"updated_at"`
	// DueAt is set only in one sale's payouts, once every other condition is met.
	DueAt *time.Time `json:"due_at,omitempty"`
	// CreditFunding is set only for staff, when granted credit paid for the
	// buyer's order: only the owner may approve this payout.
	CreditFunding *walletledger.CreditFunding `json:"credit_funding,omitempty"`
}
