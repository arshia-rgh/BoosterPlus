package payments

import (
	"context"
	"errors"
	"regexp"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/transferattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/paymentroutes"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
)

// ManualPayoutInput records an already completed external transfer, never sends it.
type ManualPayoutInput struct {
	RequestKey      string                `json:"request_key"`
	Version         int                   `json:"version"`
	Amount          string                `json:"amount"`
	Currency        string                `json:"currency"`
	Network         string                `json:"network"`
	Recipient       nowpayments.Recipient `json:"recipient"`
	TransactionHash string                `json:"transaction_hash"`
	CompletedAt     time.Time             `json:"completed_at"`
	Reason          string                `json:"reason"`
	Confirm         bool                  `json:"confirm"`
}

// ManualPayoutReceipt distinguishes staff confirmation from provider evidence.
type ManualPayoutReceipt struct {
	ID              string    `json:"id"`
	TransactionHash string    `json:"transaction_hash"`
	CompletedAt     time.Time `json:"completed_at"`
	RecordedAt      time.Time `json:"recorded_at"`
}

// ManualRecording describes server-checked eligibility, not permission to send funds.
type ManualRecording struct {
	Available     bool       `json:"available"`
	Reason        string     `json:"reason"`
	EligibleAfter *time.Time `json:"eligible_after,omitempty"`
}

var evmTransaction = regexp.MustCompile(`^0x[0-9a-fA-F]{64}$`)
var tronTransaction = regexp.MustCompile(`^[0-9a-fA-F]{64}$`)
var solanaTransaction = regexp.MustCompile(`^[1-9A-HJ-NP-Za-km-z]{64,88}$`)

func manualHash(network, value string) (string, bool) {
	switch network {
	case "bsc", "eth":
		return strings.ToLower(value), evmTransaction.MatchString(value)
	case "trx":
		return strings.ToLower(value), tronTransaction.MatchString(value)
	case "sol":
		return value, solanaTransaction.MatchString(value)
	default:
		return "", false
	}
}

func manualReceipt(row *ent.ManualPayout) *ManualPayoutReceipt {
	return &ManualPayoutReceipt{ID: row.ID, TransactionHash: row.TransactionHash, CompletedAt: row.CompletedAt, RecordedAt: row.CreatedAt}
}

func (s *Store) manualRecording(ctx context.Context, tx *ent.Tx, row *ent.MoneyTransfer) (*ManualRecording, error) {
	result := &ManualRecording{}
	switch {
	case s.outgoingEnabled:
		result.Reason = "automatic_enabled"
	case row.State == "confirmed":
		result.Reason = "completed"
	case row.Kind != "seller_payout" || row.Account != s.account:
		result.Reason = "unavailable"
	case row.CurrentAttempt != "":
		result.Reason = "provider_attempt"
	case row.State != "verified" || row.RecipientAt == nil:
		result.Reason = "recipient_required"
	case !paymentroutes.ManualPayoutNetwork(row.Network):
		result.Reason = "unsupported_network"
	default:
		attempted, err := tx.TransferAttempt.Query().Where(transferattempt.TransferIDEQ(row.ID)).Exist(ctx)
		if err != nil {
			return nil, err
		}
		if attempted {
			result.Reason = "provider_attempt"
			return result, nil
		}
		due, err := s.sellerEligible(ctx, tx, row)
		if err != nil {
			if !errors.Is(err, ErrConflict) && !ent.IsNotFound(err) {
				return nil, err
			}
			result.Reason = "eligibility_hold"
			// The authoritative eligibility check returns a date only after all
			// non-time prerequisites pass. Disputes and incomplete delivery must
			// not suggest that waiting for a date will make the payout available.
			if !due.IsZero() {
				result.EligibleAfter = &due
			}
			return result, nil
		}
		result.Available = true
	}
	return result, nil
}
