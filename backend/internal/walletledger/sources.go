package walletledger

import (
	"context"
	"errors"
	"slices"
	"strconv"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
)

func decimal(n int64) string { return strconv.FormatInt(n, 10) }

func entrySources(ctx context.Context, db DB, id string) (out []Source, result error) {
	rows, err := db.QueryContext(ctx, "SELECT source_key,amount_delta,ordinal FROM wallet_entry_sources WHERE entry_id=? ORDER BY ordinal,source_key", id)
	if err != nil {
		return nil, err
	}
	defer func() { result = errors.Join(result, rows.Close()) }()
	out = []Source{}
	for rows.Next() {
		var source Source
		if err = rows.Scan(&source.Key, &source.Amount, &source.Ordinal); err != nil {
			return nil, err
		}
		out = append(out, source)
	}
	return out, rows.Err()
}

func verifySources(ctx context.Context, db DB, id string, expected []Source) error {
	actual, err := entrySources(ctx, db, id)
	if err != nil {
		return err
	}
	if !slices.Equal(actual, expected) {
		return ErrConflict
	}
	return nil
}

func applySources(ctx context.Context, tx *ent.Tx, id string, m movement) error {
	var cash, promo int64
	for _, source := range m.sources {
		if source.Key == "" || source.Amount == 0 || source.Ordinal < 0 {
			return ErrInvalid
		}
		if source.Key == "cash" {
			cash += source.Amount
		} else {
			promo += source.Amount
			result, err := tx.ExecContext(ctx, "UPDATE wallet_grants SET available_minor=available_minor+? WHERE id=? AND user_id=? AND available_minor+?>=0 AND available_minor+?<=amount_minor", source.Amount, source.Key, m.user, source.Amount, source.Amount)
			if err != nil {
				return err
			}
			changed, err := result.RowsAffected()
			if err != nil {
				return err
			}
			if changed != 1 {
				return ErrConflict
			}
		}
		_, err := tx.ExecContext(ctx, "INSERT INTO wallet_entry_sources(entry_id,source_key,order_id,user_id,amount_delta,ordinal) VALUES (?,?,?,?,?,?)", id, source.Key, m.order, m.user, source.Amount, source.Ordinal)
		if err != nil {
			return err
		}
	}
	if len(m.sources) > 0 && (cash != m.cash || promo != m.promo) {
		return ErrConflict
	}
	return nil
}
