package payments

import (
	"context"
	"crypto/rand"
	"database/sql"
	"errors"
	"slices"
	"strconv"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// WalletSettings govern future top-ups and withdrawals only.
type WalletSettings struct {
	Version          int    `json:"version"`
	RateMode         string `json:"rate_mode"`
	FeeMode          string `json:"fee_mode"`
	MinTopupMinor    string `json:"min_topup_minor"`
	MinWithdrawMinor string `json:"min_withdraw_minor"`
	// UpdatedAt is the owner's last save; nil for settings saved before migration 66.
	UpdatedAt *time.Time `json:"updated_at"`
}

// WalletBalance shows the spendable balance and funds held for withdrawals.
type WalletBalance struct {
	AvailableMinor       string            `json:"available_minor"`
	HeldMinor            string            `json:"held_minor"`
	PromoAvailableMinor  string            `json:"promo_available_minor"`
	PendingEarningsMinor string            `json:"pending_earnings_minor"`
	EligiblePromo        map[string]string `json:"eligible_promo_by_category"`
	Version              int64             `json:"version"`
	Frozen               bool              `json:"frozen"`
}

// WalletEntry is one immutable movement in the customer’s USD wallet.
type WalletEntry struct {
	Sources        *[]WalletEntrySource `json:"sources,omitempty"`
	ID             string               `json:"id"`
	Kind           string               `json:"kind"`
	ReferenceID    string               `json:"reference_id"`
	AmountMinor    string               `json:"amount_minor"`
	AvailableDelta string               `json:"available_delta"`
	CashDelta      string               `json:"cash_delta"`
	PromoDelta     string               `json:"promo_delta"`
	HeldDelta      string               `json:"held_delta"`
	CreatedAt      time.Time            `json:"created_at"`
	BalanceAfter   *WalletAfter         `json:"balance_after"`
	Source         WalletSource         `json:"source"`
	Description    string               `json:"description"`
	Person         *WalletPerson        `json:"person,omitempty"`
	ActorID        string               `json:"actor_id,omitempty"`
	ActorName      string               `json:"actor_name,omitempty"`
	ActorStaff     bool                 `json:"actor_staff,omitempty"`
	Reason         string               `json:"reason,omitempty"`
}

// FundingAgreement is the published customer-facing agreement shown before creating a top-up.
type FundingAgreement struct {
	ID    string `json:"id"`
	Label string `json:"label"`
	Text  string `json:"text"`
}

// WalletView contains current settings, withdrawal routes and recent wallet history.
type WalletView struct {
	FundingAvailable bool              `json:"funding_available"`
	FundingPolicy    *FundingAgreement `json:"funding_policy"`
	WalletBalance
	Settings     WalletSettings     `json:"settings"`
	Routes       []Route            `json:"routes"`
	Entries      []WalletEntry      `json:"entries"`
	Topups       []WalletTopup      `json:"topups"`
	Withdrawals  []WalletWithdrawal `json:"withdrawals"`
	Grants       []WalletGrant      `json:"grants"`
	ActivityNext string             `json:"activity_next"`
	// Refunds is what a paused wallet still owes for refunded top-ups.
	Refunds *CustomerRefunds `json:"refunds"`
}

// fundingPolicy checks the published agreement independently of historical
// wallet reads, order receipts and withdrawal authority.
func (s *Store) fundingPolicy(ctx context.Context, client *ent.Client) (*PolicyView, error) {
	if !s.enabled || s.provider == nil {
		return nil, nil
	}
	policy, err := published(ctx, client)
	if err != nil || policy == nil {
		return nil, err
	}
	if !eligibleWalletPolicy(policy.Data) {
		return nil, nil
	}
	return policy, nil
}

// Older agreements remain readable, but only current USD wallet terms authorize spending or funding.
func eligibleWalletPolicy(data Policy) bool {
	return data.Method == "wallet" && slices.Contains(data.Currencies, "USD") && validateCheckoutPolicy(data) == nil && validateRemedies(data.Remedies) == nil
}

func walletSettings(ctx context.Context, db walletledger.DB) (WalletSettings, error) {
	var out WalletSettings
	err := walletledger.One(ctx, db, "SELECT version,rate_mode,fee_mode,min_topup_minor,min_withdraw_minor,updated_at FROM wallet_settings WHERE id=1", nil, &out.Version, &out.RateMode, &out.FeeMode, &out.MinTopupMinor, &out.MinWithdrawMinor, &out.UpdatedAt)
	return out, err
}

// SaveWalletSettings requires a fresh owner session and the settings version reviewed.
func (s *Store) SaveWalletSettings(ctx context.Context, p *identity.Principal, input WalletSettings) (WalletSettings, error) {
	_, e1 := walletledger.Cents(input.MinTopupMinor)
	_, e2 := walletledger.Cents(input.MinWithdrawMinor)
	if input.RateMode == "floating" && input.FeeMode == "customer" || input.Version < 1 || input.Version >= maxVersion || e1 != nil || e2 != nil || !slices.Contains([]string{"fixed", "floating"}, input.RateMode) || !slices.Contains([]string{"merchant", "customer"}, input.FeeMode) {
		return WalletSettings{}, ErrInvalid
	}
	var out WalletSettings
	err := s.auth.AuthorizedTransaction(ctx, p, "owner", true, func(tx *ent.Tx, current *identity.Principal) error {
		res, e := tx.ExecContext(ctx, "UPDATE wallet_settings SET version=version+1,rate_mode=?,fee_mode=?,min_topup_minor=?,min_withdraw_minor=?,updated_at=? WHERE id=1 AND version=?", input.RateMode, input.FeeMode, input.MinTopupMinor, input.MinWithdrawMinor, s.instant(), input.Version)
		if e != nil {
			return e
		}
		count, e := res.RowsAffected()
		if e != nil {
			return e
		}
		if count != 1 {
			return ErrConflict
		}
		out, e = walletSettings(ctx, tx)
		if e != nil {
			return e
		}
		return tx.AuthAudit.Create().SetID(rand.Text()).SetActorID(current.User.ID).SetActorReference(current.User.ID).SetAction("payments.wallet_settings_updated").SetTargetID("wallet").SetMetadata(map[string]string{
			"version": strconv.Itoa(out.Version), "rate_mode": out.RateMode, "fee_mode": out.FeeMode, "min_topup_minor": out.MinTopupMinor, "min_withdraw_minor": out.MinWithdrawMinor,
		}).SetCreatedAt(s.instant()).Exec(ctx)
	})
	return out, err
}
func walletBalance(ctx context.Context, db walletledger.DB, user string) (WalletBalance, error) {
	out := WalletBalance{AvailableMinor: "0", HeldMinor: "0", PromoAvailableMinor: "0", PendingEarningsMinor: "0", Version: 1, EligiblePromo: map[string]string{"shop": "0", "accounts": "0", "boosting": "0"}}
	var shop, accounts, boosting string
	err := walletledger.One(ctx, db, "SELECT COALESCE(w.available_minor,0),COALESCE(w.held_minor,0),COALESCE(w.promo_minor,0),COALESCE(w.version,1),COALESCE(w.frozen,FALSE),COALESCE((SELECT SUM(available_minor) FROM wallet_grants WHERE user_id=u.id AND (category_mask&1)<>0),0),COALESCE((SELECT SUM(available_minor) FROM wallet_grants WHERE user_id=u.id AND (category_mask&2)<>0),0),COALESCE((SELECT SUM(available_minor) FROM wallet_grants WHERE user_id=u.id AND (category_mask&4)<>0),0),COALESCE((SELECT SUM(g.net_minor) FROM booster_pay_assignments a JOIN booster_pay_agreements g ON g.assignment_id=a.id AND g.state='accepted' LEFT JOIN booster_pay_releases r ON r.assignment_id=a.id WHERE a.booster_id=u.id AND r.assignment_id IS NULL),0) FROM users u LEFT JOIN wallets w ON w.user_id=u.id WHERE u.id=?", []any{user}, &out.AvailableMinor, &out.HeldMinor, &out.PromoAvailableMinor, &out.Version, &out.Frozen, &shop, &accounts, &boosting, &out.PendingEarningsMinor)
	if errors.Is(err, sql.ErrNoRows) {
		err = nil
	} else if err == nil {
		out.EligiblePromo = map[string]string{"shop": shop, "accounts": accounts, "boosting": boosting}
	}
	return out, err
}

type scanner interface{ Scan(...any) error }

func walletRows[T any](ctx context.Context, db walletledger.DB, query string, args []any, scan func(scanner) (T, error)) (list []T, err error) {
	rows, err := db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	list = []T{}
	for rows.Next() {
		value, e := scan(rows)
		if e != nil {
			return nil, e
		}
		list = append(list, value)
	}
	return list, rows.Err()
}

// Wallet returns the signed-in customer’s balances and recent activity in one snapshot.
func (s *Store) Wallet(ctx context.Context, p *identity.Principal) (WalletView, error) {
	return s.walletView(ctx, p, "", "")
}
func (s *Store) walletView(ctx context.Context, p *identity.Principal, topupID, withdrawalID string) (view WalletView, result error) {
	return s.walletViewPortal(ctx, p, topupID, withdrawalID, "account")
}

// BoosterWallet exposes earnings and withdrawals under the separate pro identity.
func (s *Store) BoosterWallet(ctx context.Context, p *identity.Principal) (WalletView, error) {
	return s.walletViewPortal(ctx, p, "", "", "booster")
}

func (s *Store) walletViewPortal(ctx context.Context, p *identity.Principal, topupID, withdrawalID, capability string) (view WalletView, result error) {
	if topupID != "" && !validID(topupID) || withdrawalID != "" && !validID(withdrawalID) {
		return WalletView{}, ErrInvalid
	}
	if err := identity.Require(p, capability); err != nil {
		return WalletView{}, err
	}
	tx, err := s.client.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelRepeatableRead})
	if err != nil {
		return WalletView{}, err
	}
	defer func() {
		if result != nil {
			result = errors.Join(result, tx.Rollback())
		}
	}()
	out := WalletView{Routes: []Route{{Code: "usdtbsc", Network: "bsc", Label: "USDT on BNB Smart Chain"}}}
	policy, e := s.fundingPolicy(ctx, tx.Client())
	if e != nil {
		return out, e
	}
	out.FundingAvailable = policy != nil && capability == "account"
	if out.FundingAvailable {
		out.FundingPolicy = &FundingAgreement{ID: policy.ID, Label: policy.Data.Label, Text: policy.Data.Text}
	}
	user := p.User.ID
	if out.WalletBalance, err = walletBalance(ctx, tx, user); err != nil {
		return out, err
	}
	var short map[string]bool
	if out.Refunds, short, err = customerRefunds(ctx, tx, user, out.WalletBalance); err != nil {
		return out, err
	}
	if out.Settings, err = walletSettings(ctx, tx); err != nil {
		return out, err
	}
	if out.Grants, err = walletGrants(ctx, tx, user); err != nil {
		return out, err
	}
	activity, err := walletActivity(ctx, tx, activityFilter{User: user}, false)
	if err != nil {
		return out, err
	}
	out.Entries, out.ActivityNext = activity.Entries, activity.Next
	if out.Topups, err = walletRows(ctx, tx, topupColumns+" WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 50", []any{user}, scanTopup); err != nil {
		return out, err
	}
	if out.Withdrawals, err = walletRows(ctx, tx, withdrawalColumns+" WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 50", []any{user}, scanWithdrawal); err != nil {
		return out, err
	}
	// A return link may refer to an older request outside the recent history.
	if topupID != "" && len(out.Topups) == 50 && !slices.ContainsFunc(out.Topups, func(v WalletTopup) bool { return v.ID == topupID }) {
		selected, e := walletRows(ctx, tx, topupColumns+" WHERE user_id=? AND id=?", []any{user, topupID}, scanTopup)
		if e != nil {
			return out, e
		}
		out.Topups = append(out.Topups, selected...)
	}
	if err = addTopupNotices(ctx, tx, out.Topups, short); err != nil {
		return out, err
	}
	if withdrawalID != "" && len(out.Withdrawals) == 50 && !slices.ContainsFunc(out.Withdrawals, func(v WalletWithdrawal) bool { return v.ID == withdrawalID }) {
		selected, e := walletRows(ctx, tx, withdrawalColumns+" WHERE user_id=? AND id=?", []any{user, withdrawalID}, scanWithdrawal)
		if e != nil {
			return out, e
		}
		out.Withdrawals = append(out.Withdrawals, selected...)
	}
	for i := range out.Withdrawals {
		out.Withdrawals[i].ClaimedBy = ""
	}
	return out, tx.Commit()
}
