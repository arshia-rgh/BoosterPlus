package walletledger

import (
	"context"
	"errors"
	"math"
	"slices"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
)

// Source is an immutable allocation to cash or an original grant lot.
type Source struct {
	Key     string `json:"key"`
	Amount  int64  `json:"amount_minor,string"`
	Ordinal int    `json:"ordinal"`
}

// Funding binds an exact reviewed purchase split to the wallet revision.
type Funding struct {
	Frozen        bool     `json:"frozen"`
	Shortfall     int64    `json:"shortfall_minor,string"`
	Version       int64    `json:"wallet_version"`
	Category      string   `json:"category"`
	Total         int64    `json:"total_minor,string"`
	Cash          int64    `json:"cash_minor,string"`
	Promo         int64    `json:"promo_minor,string"`
	EligiblePromo int64    `json:"eligible_promo_minor,string"`
	Sufficient    bool     `json:"sufficient"`
	Sources       []Source `json:"sources"`
}

// CategoryMask accepts only the three product families approved for grants.
func CategoryMask(category string) int {
	switch category {
	case "shop":
		return 1
	case "accounts":
		return 2
	case "boosting":
		return 4
	default:
		return 0
	}
}

// Plan reads a consistent snapshot supplied by the caller; it reserves no funds.
func Plan(ctx context.Context, db DB, user, category, amount string) (out Funding, result error) {
	total, err := Cents(amount)
	mask := CategoryMask(category)
	if err != nil || mask == 0 {
		return out, ErrInvalid
	}
	balance, err := ReadBalance(ctx, db, user)
	if err != nil {
		return out, err
	}
	out = Funding{Frozen: balance.Frozen, Version: balance.Version, Category: category, Total: total, Sources: []Source{}}
	rows, err := db.QueryContext(ctx, "SELECT id,available_minor,category_mask FROM wallet_grants WHERE user_id=? AND available_minor>0 ORDER BY created_at,id", user)
	if err != nil {
		return out, err
	}
	defer func() { result = errors.Join(result, rows.Close()) }()
	var allPromo int64
	for rows.Next() {
		var id string
		var available int64
		var categories int
		if err = rows.Scan(&id, &available, &categories); err != nil {
			return out, err
		}
		if available < 1 || allPromo > math.MaxInt64-available || categories < 1 || categories > 7 {
			return out, ErrConflict
		}
		allPromo += available
		if categories&mask == 0 {
			continue
		}
		out.EligiblePromo += available
		used := min(available, total-out.Promo)
		if used > 0 {
			out.Sources = append(out.Sources, Source{Key: id, Amount: used, Ordinal: len(out.Sources)})
			out.Promo += used
		}
	}
	if err = rows.Err(); err != nil {
		return out, err
	}
	if allPromo != balance.Promo {
		return out, ErrConflict
	}
	out.Cash = total - out.Promo
	if out.Cash > 0 {
		out.Sources = append(out.Sources, Source{Key: "cash", Amount: out.Cash, Ordinal: len(out.Sources)})
	}
	out.Shortfall = max(0, out.Cash-balance.Cash)
	out.Sufficient = !balance.Frozen && balance.Cash >= out.Cash
	return out, nil
}

// Pay requires the identical server-reviewed split under the wallet lock.
func Pay(ctx context.Context, tx *ent.Tx, user, orderID string, reviewed Funding, metadata Metadata, at time.Time) error {
	if _, err := Lock(ctx, tx, user); err != nil {
		return err
	}
	current, err := Plan(ctx, tx, user, reviewed.Category, decimal(reviewed.Total))
	if err != nil {
		return err
	}
	if current.Version != reviewed.Version || current.Cash != reviewed.Cash || current.Promo != reviewed.Promo || !slices.Equal(current.Sources, reviewed.Sources) {
		return ErrConflict
	}
	if !current.Sufficient {
		balance, readErr := ReadBalance(ctx, tx, user)
		if readErr != nil {
			return readErr
		}
		if balance.Frozen {
			return ErrFrozen
		}
		return ErrInsufficient
	}
	sources := make([]Source, len(current.Sources))
	for i, source := range current.Sources {
		source.Amount = -source.Amount
		sources[i] = source
	}
	_, err = postMovement(ctx, tx, movement{user: user, kind: "purchase", reference: orderID, order: orderID, cash: -current.Cash, promo: -current.Promo, sources: sources, metadata: metadata, at: at})
	return err
}

// Grant credits a previously created, empty grant lot; the owner API owns policy.
func Grant(ctx context.Context, tx *ent.Tx, user, id, amount string, metadata Metadata, at time.Time) error {
	n, err := Cents(amount)
	if err != nil {
		return err
	}
	_, err = postMovement(ctx, tx, movement{user: user, kind: "grant", reference: id, promo: n, sources: []Source{{Key: id, Amount: n}}, metadata: metadata, at: at})
	return err
}
