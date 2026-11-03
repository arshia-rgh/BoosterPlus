package payments

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// WalletEntrySource preserves an actual signed allocation to an original grant.
// Cash is recorded separately in WalletEntry.CashDelta.
type WalletEntrySource struct {
	GrantID         string   `json:"grant_id"`
	AmountMinor     string   `json:"amount_minor"`
	Categories      []string `json:"categories"`
	CustomerMessage string   `json:"customer_message"`
	Href            string   `json:"href"`
}

// ActivityEntry adds original grant details only to an authorized exact receipt.
func (s *Store) ActivityEntry(ctx context.Context, p *identity.Principal, user, id string, admin bool) (WalletEntry, error) {
	capability := "account"
	if admin {
		capability = "admin"
	} else if p != nil && p.User != nil && p.User.Portal == string(identity.PortalBooster) {
		capability = "booster"
	}
	if err := identity.Require(p, capability); err != nil {
		return WalletEntry{}, err
	}
	if !admin {
		user = p.User.ID
	}
	if !validID(user) || !validID(id) {
		return WalletEntry{}, ErrInvalid
	}
	entry, err := onlyEntry(walletActivity(ctx, s.client, activityFilter{User: user, Entry: id}, admin))
	if err != nil {
		return WalletEntry{}, err
	}
	sources, err := walletRows(ctx, s.client, "SELECT g.id,s.amount_delta,g.category_mask,g.customer_message FROM wallet_entry_sources s JOIN wallet_grants g ON g.id=s.source_key AND g.user_id=s.user_id WHERE s.entry_id=? AND s.user_id=? ORDER BY s.ordinal,s.source_key", []any{id, user}, func(row scanner) (WalletEntrySource, error) {
		out := WalletEntrySource{Categories: []string{}}
		var mask int
		if e := row.Scan(&out.GrantID, &out.AmountMinor, &mask, &out.CustomerMessage); e != nil {
			return out, e
		}
		for _, category := range []string{"shop", "accounts", "boosting"} {
			if mask&walletledger.CategoryMask(category) != 0 {
				out.Categories = append(out.Categories, category)
			}
		}
		out.Href = "/account/wallet?grant=" + out.GrantID
		if admin {
			out.Href = "/admin/finance/wallets/" + user + "?grant=" + out.GrantID
		}
		return out, nil
	})
	if err == nil {
		entry.Sources = &sources
	}
	return entry, err
}
