package payments

import (
	"context"
	"database/sql"
	"encoding/base64"
	"errors"
	"strconv"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// AdminWallet joins an explicitly selected person to their financial records.
type AdminWallet struct {
	Person      WalletPerson       `json:"person"`
	Balance     WalletBalance      `json:"balance"`
	Grants      []WalletGrant      `json:"grants"`
	Activity    WalletActivity     `json:"activity"`
	Withdrawals []WalletWithdrawal `json:"withdrawals"`
	// Refunds are the refunded top-up payments a paused wallet still owes.
	Refunds []WalletRefund `json:"refunds"`
}

func walletPerson(ctx context.Context, db walletledger.DB, user string) (out WalletPerson, err error) {
	if !validID(user) {
		return out, ErrInvalid
	}
	err = walletledger.One(ctx, db, "SELECT id,portal,CASE WHEN staff_alias<>'' THEN staff_alias ELSE display_name END,email FROM users WHERE id=? AND portal IN ('customer','booster')", []any{user}, &out.ID, &out.Portal, &out.DisplayName, &out.Email)
	if errors.Is(err, sql.ErrNoRows) {
		err = &ent.NotFoundError{}
	}
	return out, err
}

// InspectWallet audits financial inspection without granting general staff wallets.
func (s *Store) InspectWallet(ctx context.Context, p *identity.Principal, user string) (out AdminWallet, err error) {
	err = s.auth.AuthorizedTransaction(ctx, p, "admin", false, func(tx *ent.Tx, current *identity.Principal) error {
		var e error
		if out.Person, e = walletPerson(ctx, tx, user); e != nil {
			return e
		}
		if out.Balance, e = walletBalance(ctx, tx, user); e != nil {
			return e
		}
		if out.Refunds, e = pausedRefunds(ctx, tx, user, out.Balance); e != nil {
			return e
		}
		if out.Grants, e = walletGrants(ctx, tx, user); e != nil {
			return e
		}
		if out.Activity, e = walletActivity(ctx, tx, activityFilter{User: user}, true); e != nil {
			return e
		}
		out.Withdrawals, e = walletRows(ctx, tx, withdrawalColumns+" WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 50", []any{user}, scanWithdrawal)
		if e != nil {
			return e
		}
		forClaimer(out.Withdrawals, current.User.ID)
		for i := range out.Withdrawals {
			out.Withdrawals[i].Person = &out.Person
		}
		return s.audit(ctx, tx, current, "wallet_inspected", user)
	})
	return out, err
}

// AdminTopup includes an administrative person reference but no invoice login link.
type AdminTopup struct {
	WalletTopup
	UserID string       `json:"user_id"`
	Person WalletPerson `json:"person"`
	// CreditedMinor is the cash from this top-up that was not taken back.
	CreditedMinor string         `json:"credited_minor"`
	Payments      []TopupPayment `json:"payments"`
}

// WalletDeposits includes all funding states, separately from order payments.
type WalletDeposits struct {
	Topups []AdminTopup `json:"topups"`
	Next   string       `json:"next"`
}

func scanAdminTopup(row scanner) (out AdminTopup, err error) {
	err = row.Scan(&out.ID, &out.AmountMinor, &out.State, &out.CreatedAt, &out.SettingsVersion, &out.RateMode, &out.FeeMode, &out.PolicyID, &out.UserID, &out.Person.Portal, &out.Person.DisplayName, &out.Person.Email)
	out.Person.ID = out.UserID
	return out, err
}

// Deposits lists wallet top-ups for staff, or only the selected one.
func (s *Store) Deposits(ctx context.Context, p *identity.Principal, user, state, after, selected string) (out WalletDeposits, err error) {
	out.Topups = []AdminTopup{}
	if err = identity.Require(p, "admin"); err != nil {
		return out, err
	}
	query := "SELECT t.id,t.amount_minor,t.state,t.created_at,t.settings_version,t.rate_mode,t.fee_mode,t.policy_id,u.id,u.portal,u.display_name,u.email FROM wallet_topups t JOIN users u ON u.id=t.user_id WHERE u.portal='customer'"
	args := []any{}
	if selected != "" {
		if !validID(selected) {
			return out, ErrInvalid
		}
		query += " AND t.id=?"
		args = append(args, selected)
		state, after = "", ""
	}
	if user != "" {
		if !validID(user) {
			return out, ErrInvalid
		}
		query += " AND t.user_id=?"
		args = append(args, user)
	}
	if state != "" {
		if !codePattern.MatchString(state) {
			return out, ErrInvalid
		}
		// Money waiting for staff belongs to "review", also on a credited top-up.
		switch state {
		case "review":
			query += " AND (t.state='review' OR " + walletledger.TopupMoneyWaiting + ")"
		case "settled", "taken_back":
			query += " AND t.state=? AND NOT " + walletledger.TopupMoneyWaiting
			args = append(args, state)
		default:
			query += " AND t.state=?"
			args = append(args, state)
		}
	}
	if after != "" {
		at, id, e := cursorAfter(after)
		if e != nil {
			return out, e
		}
		query += " AND (t.created_at<? OR(t.created_at=? AND t.id<?))"
		args = append(args, at, at, id)
	}
	out.Topups, err = walletRows(ctx, s.client, query+" ORDER BY t.created_at DESC,t.id DESC LIMIT 51", args, scanAdminTopup)
	if err != nil {
		return out, err
	}
	if len(out.Topups) > 50 {
		last := out.Topups[49]
		out.Next = base64.RawURLEncoding.EncodeToString([]byte(last.CreatedAt.Format(time.RFC3339Nano) + "|" + last.ID))
		out.Topups = out.Topups[:50]
	}
	ids := make([]string, len(out.Topups))
	for i, v := range out.Topups {
		ids[i] = v.ID
	}
	reviews, err := topupReviews(ctx, s.client, ids)
	for i := range out.Topups {
		review := reviews[out.Topups[i].ID]
		out.Topups[i].CreditedMinor = strconv.FormatInt(review.credited, 10)
		out.Topups[i].Payments = append([]TopupPayment{}, review.payments...)
	}
	return out, err
}

func (s *Store) ownActivity(ctx context.Context, p *identity.Principal, capability, after, entry string) (WalletActivity, error) {
	if err := identity.Require(p, capability); err != nil {
		return WalletActivity{}, err
	}
	return walletActivity(ctx, s.client, activityFilter{User: p.User.ID, After: after, Entry: entry}, false)
}

func onlyEntry(page WalletActivity, err error) (WalletEntry, error) {
	if err != nil {
		return WalletEntry{}, err
	}
	if len(page.Entries) != 1 {
		return WalletEntry{}, &ent.NotFoundError{}
	}
	return page.Entries[0], nil
}

func walletPeople(ctx context.Context, db walletledger.DB, ids []string) (map[string]*WalletPerson, error) {
	out := map[string]*WalletPerson{}
	if len(ids) == 0 {
		return out, nil
	}
	args := make([]any, len(ids))
	for i, id := range ids {
		args[i] = id
	}
	query := "SELECT id,portal,CASE WHEN staff_alias<>'' THEN staff_alias ELSE display_name END,email FROM users WHERE portal IN ('customer','booster') AND id IN (" + strings.TrimSuffix(strings.Repeat("?,", len(ids)), ",") + ")"
	people, err := walletRows(ctx, db, query, args, func(row scanner) (WalletPerson, error) {
		var person WalletPerson
		e := row.Scan(&person.ID, &person.Portal, &person.DisplayName, &person.Email)
		return person, e
	})
	if err != nil {
		return nil, err
	}
	for _, person := range people {
		out[person.ID] = &person
	}
	return out, nil
}
