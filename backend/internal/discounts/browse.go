package discounts

import (
	"context"
	"database/sql"
	"errors"
	"log/slog"
	"strconv"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlistingrelease"
)

// reprojectBatchSize bounds each inventory read, not the total inventory.
const reprojectBatchSize = 200

// ListingFacts reads a listing's price facts from its current published release.
func ListingFacts(ctx context.Context, client *ent.Client, row *ent.AccountListing) (Listing, error) {
	facts := Listing{ID: row.ID, GameID: row.GameID, Origin: string(row.Origin), OfferID: row.OfferID, Currency: row.PublicCurrency, Total: row.PublicAmountMinor}
	release, err := client.AccountListingRelease.Query().Where(accountlistingrelease.IDEQ(row.CurrentRelease), accountlistingrelease.ListingIDEQ(row.ID)).Only(ctx)
	if err != nil {
		return facts, err
	}
	facts.Base, facts.Undiscountable = CommissionBase(release.Data["commission"])
	return facts, nil
}

// CommissionBase reads the commissioned base of a published listing release.
// A missing commission is a legacy listing (base zero); a present but
// unreadable base reports undiscountable so the listing keeps its price.
func CommissionBase(commission any) (base int64, undiscountable bool) {
	if commission == nil {
		return 0, false
	}
	values, ok := commission.(map[string]any)
	if !ok {
		return 0, true
	}
	text, ok := values["base_minor"].(string)
	if !ok {
		return 0, true
	}
	base, ok = ParseMinor(text)
	return base, !ok
}

// Reproject refreshes the browse key of published listings so price sorting
// and the maximum-price filter follow live discounts. The key only orders and
// filters; displayed and charged prices are always computed on read.
func Reproject(ctx context.Context, tx *ent.Tx, now time.Time) error {
	set, err := Load(ctx, tx.Client(), now)
	if err != nil {
		return err
	}
	after := ""
	for {
		rows, readErr := tx.AccountListing.Query().Where(accountlisting.StateEQ("published"), accountlisting.CurrentReleaseNEQ(""), accountlisting.IDGT(after)).Order(ent.Asc(accountlisting.FieldID)).Limit(reprojectBatchSize).All(ctx)
		if readErr != nil {
			return readErr
		}
		for _, row := range rows {
			if err = reprojectRow(ctx, tx, set, row); err != nil {
				return err
			}
		}
		if len(rows) < reprojectBatchSize {
			return nil
		}
		after = rows[len(rows)-1].ID
		if err = ctx.Err(); err != nil {
			return err
		}
	}
}

func reprojectRow(ctx context.Context, tx *ent.Tx, set *Set, row *ent.AccountListing) error {
	if row.State != "published" || row.CurrentRelease == "" {
		return nil
	}
	facts, err := ListingFacts(ctx, tx.Client(), row)
	if err != nil {
		return err
	}
	price, err := set.Account(ctx, tx.Client(), facts)
	if err != nil {
		return err
	}
	var key *int64
	if price.View.Discount != nil {
		final, parseErr := strconv.ParseInt(price.View.AmountMinor, 10, 64)
		if parseErr != nil {
			return parseErr
		}
		key = &final
	}
	if key == nil && row.BrowseAmountMinor == nil || key != nil && row.BrowseAmountMinor != nil && *key == *row.BrowseAmountMinor {
		return nil
	}
	// The browse key is not part of the listing's edit version.
	update := tx.AccountListing.UpdateOneID(row.ID)
	if key == nil {
		update.ClearBrowseAmountMinor()
	} else {
		update.SetBrowseAmountMinor(*key)
	}
	_, err = update.Save(ctx)
	return err
}

// ReprojectNow uses the same serialization boundary as staff rules, seller
// decisions and reservations. READ COMMITTED sees changes that completed while
// waiting for the fence, and the fence prevents stale maintenance writes from
// overwriting a newer price or publication.
func ReprojectNow(ctx context.Context, client *ent.Client, now time.Time) (err error) {
	started := time.Now()
	tx, err := client.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelReadCommitted})
	if err != nil {
		return err
	}
	defer func() {
		if err != nil {
			err = errors.Join(err, tx.Rollback())
		}
	}()
	result, err := tx.ExecContext(ctx, "UPDATE auth_controls SET version=version+1 WHERE id=1")
	if err != nil {
		return err
	}
	count, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if count != 1 {
		return errors.New("discount browse refresh authorization fence unavailable")
	}
	// The worker may have waited behind a rule starting now. Advance the
	// supplied clock by that wait so its new start is not read as still future.
	if err = Reproject(ctx, tx, now.Add(time.Since(started))); err != nil {
		return err
	}
	return tx.Commit()
}

// RunReprojection refreshes browse keys every minute, so a rule or seller
// discount crossing its start or end date reorders listings within a minute.
func RunReprojection(ctx context.Context, client *ent.Client, logger *slog.Logger) {
	ticker := time.NewTicker(time.Minute)
	defer ticker.Stop()
	for {
		if err := ReprojectNow(ctx, client, time.Now()); err != nil && ctx.Err() == nil {
			logger.ErrorContext(ctx, "discount browse refresh requires attention")
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// ReprojectListing refreshes one listing's browse key.
func ReprojectListing(ctx context.Context, tx *ent.Tx, id string, now time.Time) error {
	set, err := Load(ctx, tx.Client(), now)
	if err != nil {
		return err
	}
	row, err := tx.AccountListing.Get(ctx, id)
	if err != nil {
		return err
	}
	return reprojectRow(ctx, tx, set, row)
}
