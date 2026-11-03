package payments

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"slices"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// WalletGrant is one shared nonwithdrawable amount with its original restrictions.
type WalletGrant struct {
	ID              string     `json:"id"`
	UserID          string     `json:"user_id"`
	AmountMinor     string     `json:"amount_minor"`
	RemainingMinor  string     `json:"remaining_minor"`
	Categories      []string   `json:"categories"`
	CustomerMessage string     `json:"customer_message"`
	CreatedAt       time.Time  `json:"created_at"`
	ExpiresAt       *time.Time `json:"expires_at"`
}

// WalletGrantInput is an owner decision, not a general-purpose cash adjustment.
type WalletGrantInput struct {
	RequestKey      string   `json:"request_key"`
	AmountMinor     string   `json:"amount_minor"`
	Categories      []string `json:"categories"`
	Reason          string   `json:"reason"`
	CustomerMessage string   `json:"customer_message"`
}

// WalletGrantResult returns the grant and canonical current balances.
type WalletGrantResult struct {
	Grant   WalletGrant   `json:"grant"`
	Balance WalletBalance `json:"balance"`
}

const grantColumns = "SELECT id,user_id,amount_minor,available_minor,category_mask,customer_message,created_at FROM wallet_grants"

func scanGrant(row scanner) (WalletGrant, error) {
	out := WalletGrant{Categories: []string{}}
	var mask int
	err := row.Scan(&out.ID, &out.UserID, &out.AmountMinor, &out.RemainingMinor, &mask, &out.CustomerMessage, &out.CreatedAt)
	for _, category := range []string{"shop", "accounts", "boosting"} {
		if mask&walletledger.CategoryMask(category) != 0 {
			out.Categories = append(out.Categories, category)
		}
	}
	return out, err
}

func walletGrants(ctx context.Context, db walletledger.DB, user string) ([]WalletGrant, error) {
	return walletRows(ctx, db, grantColumns+" WHERE user_id=? AND available_minor>0 ORDER BY created_at,id", []any{user}, scanGrant)
}

// GrantReceipt preserves a fully spent grant's original restrictions and purpose.
func (s *Store) GrantReceipt(ctx context.Context, p *identity.Principal, user, id string, admin bool) (WalletGrant, error) {
	capability := "account"
	if admin {
		capability = "admin"
	}
	if err := identity.Require(p, capability); err != nil {
		return WalletGrant{}, err
	}
	if !admin {
		user = p.User.ID
	}
	if !validID(user) || !validID(id) {
		return WalletGrant{}, ErrInvalid
	}
	rows, err := walletRows(ctx, s.client, grantColumns+" WHERE user_id=? AND id=?", []any{user, id}, scanGrant)
	if err != nil {
		return WalletGrant{}, err
	}
	if len(rows) != 1 {
		return WalletGrant{}, &ent.NotFoundError{}
	}
	return rows[0], nil
}

func grantMask(categories []string) (int, error) {
	if len(categories) < 1 || len(categories) > 3 {
		return 0, ErrInvalid
	}
	mask := 0
	for _, category := range categories {
		bit := walletledger.CategoryMask(category)
		if bit == 0 || mask&bit != 0 {
			return 0, ErrInvalid
		}
		mask |= bit
	}
	return mask, nil
}

// GrantWallet requires recent owner authentication and a customer-only recipient.
func (s *Store) GrantWallet(ctx context.Context, p *identity.Principal, user string, input WalletGrantInput) (out WalletGrantResult, err error) {
	amount, e1 := walletledger.Cents(input.AmountMinor)
	mask, e2 := grantMask(input.Categories)
	if !validID(user) || !validID(input.RequestKey) || e1 != nil || e2 != nil || !validText(input.Reason, 1, 2000) {
		return out, ErrInvalid
	}
	if input.CustomerMessage == "" {
		input.CustomerMessage = "Promotional credit from PLAYORA"
	}
	if !validText(input.CustomerMessage, 1, 300) {
		return out, ErrInvalid
	}
	input.Categories = slices.Clone(input.Categories)
	slices.Sort(input.Categories)
	raw, err := json.Marshal(struct {
		User  string
		Input WalletGrantInput
	}{user, input})
	if err != nil {
		return out, err
	}
	digest := s.auth.RequestDigest("wallet-grant", raw)
	err = s.auth.AuthorizedTransaction(ctx, p, "owner", true, func(tx *ent.Tx, current *identity.Principal) error {
		var id, priorDigest string
		e := walletledger.One(ctx, tx, "SELECT id,request_hash FROM wallet_grants WHERE owner_id=? AND request_key=?", []any{current.User.ID, input.RequestKey}, &id, &priorDigest)
		if e != nil && !errors.Is(e, sql.ErrNoRows) {
			return e
		}
		if e == nil && priorDigest != digest {
			return ErrConflict
		}
		if errors.Is(e, sql.ErrNoRows) {
			target, lookupErr := tx.User.Get(ctx, user)
			if lookupErr != nil {
				return lookupErr
			}
			if target.Portal != string(identity.PortalCustomer) || target.Suspended || target.DeletedAt != nil {
				return ErrInvalid
			}
			if _, e = walletledger.Lock(ctx, tx, user); e != nil {
				return e
			}
			id = uuid.NewString()
			at := s.instant()
			_, e = tx.ExecContext(ctx, "INSERT INTO wallet_grants(id,user_id,request_key,request_hash,owner_id,amount_minor,category_mask,reason,customer_message,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", id, user, input.RequestKey, digest, current.User.ID, amount, mask, input.Reason, input.CustomerMessage, at)
			if e != nil {
				return e
			}
			metadata := walletledger.Metadata{ActorID: current.User.ID, Reason: input.Reason, Context: map[string]string{"title": input.CustomerMessage}}
			if e = walletledger.Grant(ctx, tx, user, id, input.AmountMinor, metadata, at); e != nil {
				return e
			}
			if e = s.audit(ctx, tx, current, "wallet_grant_created", id); e != nil {
				return e
			}
		}
		rows, e := walletRows(ctx, tx, grantColumns+" WHERE id=? AND user_id=?", []any{id, user}, scanGrant)
		if e != nil || len(rows) != 1 {
			return errors.Join(e, ErrConflict)
		}
		out.Grant = rows[0]
		out.Balance, e = walletBalance(ctx, tx, user)
		return e
	})
	return out, err
}
