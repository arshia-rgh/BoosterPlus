package payments

import (
	"context"
	"crypto/hmac"
	"database/sql"
	"encoding/json"
	"errors"
	"strconv"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// ErrFundingChanged requires review of the new split, never silent extra cash.
var ErrFundingChanged = errors.New("wallet funding split changed")

// PaidWalletFunding records the immutable purchase split, not the current quote.
type PaidWalletFunding struct {
	EntryID    string `json:"entry_id"`
	CashMinor  string `json:"cash_minor"`
	PromoMinor string `json:"promo_minor"`
}

// WalletFunding shows exact reviewed funding without exposing private grant IDs.
type WalletFunding struct {
	Frozen         bool      `json:"frozen"`
	ShortfallMinor string    `json:"shortfall_minor"`
	ContractID     string    `json:"contract_id"`
	PolicyID       string    `json:"policy_id"`
	Category       string    `json:"category"`
	TotalMinor     string    `json:"total_minor"`
	CashMinor      string    `json:"cash_minor"`
	PromoMinor     string    `json:"promo_minor"`
	EligiblePromo  string    `json:"eligible_promo_minor"`
	WalletVersion  int64     `json:"wallet_version"`
	FundingToken   string    `json:"funding_token"`
	ExpiresAt      time.Time `json:"expires_at"`
	Sufficient     bool      `json:"sufficient"`
}

func walletCategory(kind order.Kind) string {
	switch kind {
	case order.KindShop:
		return "shop"
	case order.KindAccount:
		return "accounts"
	case order.KindCustom, order.KindPackage:
		return "boosting"
	default:
		return ""
	}
}

func (s *Store) fundingToken(user, orderID, contract, policy string, expires time.Time, funding walletledger.Funding) (string, error) {
	raw, err := json.Marshal(struct {
		User, Order, Contract, Policy string
		Expires                       time.Time
		Funding                       walletledger.Funding
	}{user, orderID, contract, policy, expires, funding})
	if err != nil {
		return "", err
	}
	return s.auth.RequestDigest("wallet-funding", raw), nil
}

func (s *Store) checkFundingToken(user, orderID, contract, policy string, expires time.Time, funding walletledger.Funding, token string) error {
	expected, err := s.fundingToken(user, orderID, contract, policy, expires, funding)
	if err != nil {
		return err
	}
	if !hmac.Equal([]byte(expected), []byte(token)) {
		return ErrFundingChanged
	}
	return nil
}

// PreviewWalletFunding makes no purchase or reservation. The signed token is
// checked against the same plan under the wallet lock by Start.
func (s *Store) PreviewWalletFunding(ctx context.Context, p *identity.Principal, id, contractID string) (out WalletFunding, result error) {
	if !validID(id) || !validID(contractID) {
		return out, ErrInvalid
	}
	if err := identity.Require(p, "account"); err != nil {
		return out, err
	}
	tx, err := s.client.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelRepeatableRead})
	if err != nil {
		return out, err
	}
	defer func() {
		if result != nil {
			result = errors.Join(result, tx.Rollback())
		}
	}()
	row, err := owned(ctx, tx.Client(), p, id, false)
	if err != nil {
		return out, err
	}
	contract, err := tx.OrderContract.Get(ctx, contractID)
	if err != nil {
		return out, err
	}
	if row.CurrentContract != contract.ID || row.State != order.StateAwaitingPayment || contract.OrderID != id || contract.UserID != p.User.ID || contract.ActiveOrderID == nil || *contract.ActiveOrderID != id || contract.PaymentState != ordercontract.PaymentStateUnissued {
		return out, ErrConflict
	}
	commercial, err := decode[orders.Commercial](contract.Data)
	if err != nil {
		return out, err
	}
	policy, err := published(ctx, tx.Client())
	if err != nil {
		return out, err
	}
	if policy == nil || !eligibleWalletPolicy(policy.Data) || commercial.Currency != "USD" || !commercial.ExpiresAt.After(s.instant()) {
		return out, ErrConflict
	}
	plan, err := walletledger.Plan(ctx, tx, p.User.ID, walletCategory(row.Kind), commercial.AmountMinor)
	if err != nil {
		return out, err
	}
	token, err := s.fundingToken(p.User.ID, id, contractID, policy.ID, commercial.ExpiresAt, plan)
	if err != nil {
		return out, err
	}
	out = WalletFunding{Frozen: plan.Frozen, ShortfallMinor: strconv.FormatInt(plan.Shortfall, 10), ContractID: contractID, PolicyID: policy.ID, Category: plan.Category, TotalMinor: strconv.FormatInt(plan.Total, 10), CashMinor: strconv.FormatInt(plan.Cash, 10), PromoMinor: strconv.FormatInt(plan.Promo, 10), EligiblePromo: strconv.FormatInt(plan.EligiblePromo, 10), WalletVersion: plan.Version, FundingToken: token, ExpiresAt: commercial.ExpiresAt, Sufficient: plan.Sufficient}
	return out, tx.Commit()
}
