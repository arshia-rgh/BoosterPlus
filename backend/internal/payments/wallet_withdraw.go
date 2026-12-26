package payments

import (
	"context"
	"regexp"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownerevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

var bscAddress = regexp.MustCompile("^0x[0-9A-Fa-f]{40}$")

// WalletWithdrawInput requests a USD hold for a single USDT BSC destination.
type WalletWithdrawInput struct {
	RequestKey      string `json:"request_key"`
	AmountMinor     string `json:"amount_minor"`
	SettingsVersion int    `json:"settings_version"`
	Currency        string `json:"currency"`
	Network         string `json:"network"`
	Address         string `json:"address"`
	Memo            string `json:"memo"`
}

// WalletWithdrawal records the immutable request and its manual disposition.
type WalletWithdrawal struct {
	Person          *WalletPerson `json:"person,omitempty"`
	SentAt          *time.Time    `json:"sent_at"`
	SettingsVersion int           `json:"settings_version"`
	RequestKey      string        `json:"request_key"`
	ID              string        `json:"id"`
	UserID          string        `json:"user_id"`
	AmountMinor     string        `json:"amount_minor"`
	Currency        string        `json:"currency"`
	Network         string        `json:"network"`
	Address         string        `json:"address"`
	Memo            string        `json:"memo"`
	State           string        `json:"state"`
	ClaimedBy       string        `json:"claimed_by,omitempty"`
	ClaimedByName   string        `json:"claimed_by_name,omitempty"`
	TransactionHash string        `json:"transaction_hash"`
	Reason          string        `json:"reason"`
	CreatedAt       time.Time     `json:"created_at"`
	// Paused and PausedRecord are set only for staff.
	Paused       *WalletPause  `json:"paused,omitempty"`
	PausedRecord *PausedRecord `json:"paused_record,omitempty"`
}

// WalletDecision contains the staff decision and evidence for one held
// withdrawal. A reason on a completed one is the owner's: it records a transfer
// that was already sent when the wallet was paused, and only staff see it.
type WalletDecision struct {
	SentAt          *time.Time `json:"sent_at,omitempty"`
	State           string     `json:"state"`
	TransactionHash string     `json:"transaction_hash"`
	Reason          string     `json:"reason"`
	Confirm         bool       `json:"confirm"`
}

const withdrawalColumns = "SELECT request_key,id,user_id,amount_minor,currency,network,address,memo,state,COALESCE(claimed_by,''),COALESCE(transaction_hash,''),reason,created_at,settings_version,sent_at FROM wallet_withdrawals"

func scanWithdrawal(row scanner) (WalletWithdrawal, error) {
	var x WalletWithdrawal
	err := row.Scan(&x.RequestKey, &x.ID, &x.UserID, &x.AmountMinor, &x.Currency, &x.Network, &x.Address, &x.Memo, &x.State, &x.ClaimedBy, &x.TransactionHash, &x.Reason, &x.CreatedAt, &x.SettingsVersion, &x.SentAt)
	return x, err
}

// RequestWithdrawal holds the requested amount for one immutable destination.
func (s *Store) RequestWithdrawal(ctx context.Context, p *identity.Principal, input WalletWithdrawInput) (WalletWithdrawal, error) {
	return s.requestWithdrawal(ctx, p, input, "account")
}

// RequestBoosterWithdrawal uses only the separate pro identity's earned cash.
func (s *Store) RequestBoosterWithdrawal(ctx context.Context, p *identity.Principal, input WalletWithdrawInput) (WalletWithdrawal, error) {
	return s.requestWithdrawal(ctx, p, input, "booster")
}

func (s *Store) requestWithdrawal(ctx context.Context, p *identity.Principal, input WalletWithdrawInput, capability string) (WalletWithdrawal, error) {
	amount, err := walletledger.Cents(input.AmountMinor)
	if err != nil || !validID(input.RequestKey) || input.Currency != "usdtbsc" || input.Network != "bsc" || input.Memo != "" || !bscAddress.MatchString(input.Address) || input.Address == "0x0000000000000000000000000000000000000000" || input.SettingsVersion < 1 {
		return WalletWithdrawal{}, ErrInvalid
	}
	var out WalletWithdrawal
	err = s.auth.AuthorizedTransaction(ctx, p, capability, true, func(tx *ent.Tx, current *identity.Principal) error {
		user := current.User.ID
		found, e := walletRows(ctx, tx, withdrawalColumns+" WHERE user_id=? AND request_key=?", []any{user, input.RequestKey}, scanWithdrawal)
		if e != nil {
			return e
		}
		if len(found) > 0 {
			out = found[0]
			if out.AmountMinor != input.AmountMinor || out.Address != input.Address || out.SettingsVersion != input.SettingsVersion {
				return ErrConflict
			}
			return nil
		}
		cfg, e := walletSettings(ctx, tx)
		if e != nil {
			return e
		}
		minimum, e := walletledger.Cents(cfg.MinWithdrawMinor)
		if e != nil {
			return e
		}
		if input.SettingsVersion != cfg.Version {
			return ErrConflict
		}
		if amount < minimum {
			return ErrInvalid
		}
		at := s.instant()
		out = WalletWithdrawal{SettingsVersion: cfg.Version, RequestKey: input.RequestKey, ID: uuid.NewString(), UserID: user, AmountMinor: input.AmountMinor, Address: input.Address, Currency: input.Currency, Network: input.Network, State: "pending", CreatedAt: at}
		if e = walletledger.Hold(ctx, tx, user, out.ID, out.AmountMinor, at, walletledger.Metadata{ActorID: user, Context: map[string]string{"withdrawal_id": out.ID}}); e != nil {
			return e
		}
		_, e = tx.ExecContext(ctx, "INSERT INTO wallet_withdrawals(id,user_id,request_key,amount_minor,settings_version,currency,network,address,memo,state,created_at) VALUES (?,?,?,?,?,?,?,?,?,'pending',?)", out.ID, user, input.RequestKey, out.AmountMinor, cfg.Version, out.Currency, out.Network, out.Address, out.Memo, at)
		if e != nil {
			return e
		}
		if e = ownerevents.WithdrawalRequested(ctx, tx, out.ID); e != nil {
			return e
		}
		return s.audit(ctx, tx, current, "wallet_withdrawal_requested", out.ID)
	})
	out.ClaimedBy = ""
	return out, err
}

// DecideWithdrawal claims a manual request or records the staff disposition.
func (s *Store) DecideWithdrawal(ctx context.Context, p *identity.Principal, id string, input WalletDecision, claim bool) (WalletWithdrawal, error) {
	if !validID(id) {
		return WalletWithdrawal{}, ErrInvalid
	}
	if !claim {
		if !input.Confirm || input.State != "completed" && input.State != "failed" {
			return WalletWithdrawal{}, ErrInvalid
		}
		if input.State == "completed" {
			hash, ok := manualHash("bsc", input.TransactionHash)
			if !ok || input.SentAt == nil || input.SentAt.IsZero() || input.SentAt.After(s.instant()) || strings.Trim(hash, "0x") == "" || input.Reason != "" && !validText(input.Reason, 10, 2000) {
				return WalletWithdrawal{}, ErrInvalid
			}
			sent := input.SentAt.UTC().Truncate(time.Microsecond)
			input.SentAt = &sent
			input.TransactionHash = hash
		}
		if input.State == "failed" && (!validText(input.Reason, 1, 2000) || input.TransactionHash != "" || input.SentAt != nil) {
			return WalletWithdrawal{}, ErrInvalid
		}
	}
	var out WalletWithdrawal
	decide := func(tx *ent.Tx, current *identity.Principal) error {
		found, e := walletRows(ctx, tx, withdrawalColumns+" WHERE id=? FOR UPDATE", []any{id}, scanWithdrawal)
		if e != nil {
			return e
		}
		if len(found) == 0 {
			return ErrInvalid
		}
		out = found[0]
		if claim {
			if out.State == "processing" && out.ClaimedBy == current.User.ID {
				return nil
			}
			if out.State != "pending" {
				return ErrConflict
			}
			balance, readErr := walletBalance(ctx, tx, out.UserID)
			if readErr != nil {
				return readErr
			}
			if balance.Frozen {
				return walletledger.ErrFrozen
			}
			_, e = tx.ExecContext(ctx, "UPDATE wallet_withdrawals SET state='processing',claimed_by=? WHERE id=?", current.User.ID, id)
			if e != nil {
				return e
			}
			out.State, out.ClaimedBy = "processing", current.User.ID
			return s.audit(ctx, tx, current, "wallet_withdrawal_claimed", id)
		}
		if input.SentAt != nil && input.SentAt.Before(out.CreatedAt) {
			return ErrInvalid
		}
		if out.State == "completed" || out.State == "failed" {
			if e = staffWithdrawals(ctx, tx, []*WalletWithdrawal{&out}); e != nil {
				return e
			}
			reason := out.Reason
			if out.PausedRecord != nil {
				reason = out.PausedRecord.Reason
			}
			if out.State == input.State && out.TransactionHash == input.TransactionHash && reason == input.Reason && ((out.SentAt == nil && input.SentAt == nil) || (out.SentAt != nil && input.SentAt != nil && out.SentAt.Equal(*input.SentAt))) {
				return nil
			}
			return ErrConflict
		}
		if out.State == "pending" && input.State != "failed" {
			return ErrConflict
		}
		// A paused wallet pays nothing out. Only the owner may record a transfer
		// that had already left, with a reason, also for another person's claim.
		balance, e := walletledger.Lock(ctx, tx, out.UserID)
		if e != nil {
			return e
		}
		already := balance.Frozen && input.State == "completed"
		if already && (current.User.Role != identity.RoleOwner || input.Reason == "") {
			return walletledger.ErrFrozen
		}
		if !already && (out.State == "processing" && out.ClaimedBy != current.User.ID || input.State == "completed" && input.Reason != "") {
			return ErrConflict
		}
		at := s.instant()
		metadata := walletledger.Metadata{ActorID: current.User.ID, Reason: input.Reason, Context: map[string]string{"withdrawal_id": id}}
		if already {
			e = walletledger.CompletePausedHold(ctx, tx, out.UserID, id, out.AmountMinor, at, metadata)
		} else {
			e = walletledger.DecideHold(ctx, tx, out.UserID, id, out.AmountMinor, input.State == "failed", at, metadata)
		}
		if e != nil {
			return e
		}
		// A hash is single-use across new withdrawals and historical manual payouts.
		if input.State == "completed" {
			var prior int64
			if e = walletledger.One(ctx, tx, "SELECT (SELECT COUNT(*) FROM wallet_withdrawals WHERE network=? AND transaction_hash=?) + (SELECT COUNT(*) FROM manual_payouts WHERE network=? AND transaction_hash=?)", []any{out.Network, input.TransactionHash, out.Network, input.TransactionHash}, &prior); e != nil {
				return e
			}
			if prior != 0 {
				return ErrConflict
			}
		}
		// The customer reads this column, so the owner's reason stays out of it.
		shown := input.Reason
		if already {
			shown = ""
		}
		_, e = tx.ExecContext(ctx, "UPDATE wallet_withdrawals SET state=?,transaction_hash=NULLIF(?,''),reason=?,decided_by=?,decided_at=?,sent_at=? WHERE id=?", input.State, input.TransactionHash, shown, current.User.ID, at, input.SentAt, id)
		if e != nil {
			return e
		}
		out.State, out.TransactionHash, out.Reason, out.SentAt = input.State, input.TransactionHash, shown, input.SentAt
		if already {
			return s.auditPausedTransfer(ctx, tx, current, out, input.Reason)
		}
		return s.audit(ctx, tx, current, "wallet_withdrawal_"+input.State, id)
	}
	err := s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		if e := decide(tx, current); e != nil {
			return e
		}
		return staffWithdrawals(ctx, tx, []*WalletWithdrawal{&out})
	})
	return out, err
}
