package availability

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/url"
	"strconv"
	"strings"
	"unicode/utf8"

	"entgo.io/ent/dialect/sql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlistingrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/availabilitymatch"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/game"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
)

// AccountCriteria is an explicit public inventory filter; it never contains seller data.
type AccountCriteria struct {
	ListingID string `json:"listing_id"`
	Region    string `json:"region"`
	Rank      string `json:"rank"`
	Currency  string `json:"currency"`
	MaxAmount int64  `json:"max_amount_minor"`
}

func (c AccountCriteria) valid() bool {
	return (c.ListingID == "" || validID(c.ListingID)) && utf8.ValidString(c.Region) && utf8.ValidString(c.Rank) && len(c.Region) <= 80 && len(c.Rank) <= 80 && !strings.ContainsRune(c.Region+c.Rank, 0) && c.MaxAmount >= 0 && c.MaxAmount <= 999999999999 && (c.Currency == "" && c.MaxAmount == 0 || len(c.Currency) == 3 && c.Currency[0] >= 'A' && c.Currency[0] <= 'Z' && c.Currency[1] >= 'A' && c.Currency[1] <= 'Z' && c.Currency[2] >= 'A' && c.Currency[2] <= 'Z')
}
func criteriaData(c *AccountCriteria) (map[string]any, string, error) {
	if c == nil || !c.valid() {
		return nil, "", ErrInvalid
	}
	raw, err := json.Marshal(c)
	if err != nil {
		return nil, "", err
	}
	hash := sha256.Sum256(raw)
	var data map[string]any
	err = json.Unmarshal(raw, &data)
	return data, hex.EncodeToString(hash[:20]), err
}
func readTarget(ctx context.Context, client *ent.Client, t *ent.AvailabilityTarget) (offering, error) {
	if t.Criteria == nil {
		return readOffering(ctx, client, t.Slug, t.PackageKey, t.VariantKey)
	}
	return readCriteria(ctx, client, t, false)
}

// readCriteria with exact set matches ranks and regions as before matchRule.
func readCriteria(ctx context.Context, client *ent.Client, t *ent.AvailabilityTarget, exact bool) (offering, error) {
	raw, err := json.Marshal(t.Criteria)
	if err != nil {
		return offering{}, err
	}
	var criteria AccountCriteria
	if err = json.Unmarshal(raw, &criteria); err != nil {
		return offering{}, err
	}
	if !criteria.valid() {
		return offering{}, ErrInvalid
	}
	return readAccounts(ctx, client, t.Slug, criteria, exact)
}

// matchRule prefixes the stock markers of account targets checked since ranks
// and regions match in any letter case and division (card #562).
const matchRule = "v2:"

func readAccounts(ctx context.Context, client *ent.Client, slug string, c AccountCriteria, exact bool) (offering, error) {
	result := offering{label: slug + " account inventory", limited: true, marker: matchRule}
	g, err := client.Game.Query().Where(game.SlugEQ(slug)).Only(ctx)
	if ent.IsNotFound(err) {
		return result, nil
	}
	if err != nil {
		return result, err
	}
	result.gameID = g.ID
	result.exists = g.Published && !g.Archived
	available, err := catalog.GameAvailable(ctx, client, g, "accounts")
	if err != nil {
		return result, err
	}
	if !available {
		return result, nil
	}
	table := sql.Table(accountlisting.Table)
	q := sql.Select(table.C(accountlisting.FieldCurrentRelease)).From(table).Where(sql.And(sql.EQ(table.C(accountlisting.FieldGameID), g.ID), sql.EQ(table.C(accountlisting.FieldState), "published")))
	if c.ListingID != "" {
		q.Where(sql.EQ(table.C(accountlisting.FieldID), c.ListingID))
		result.label += " / saved listing"
	}
	if c.Region != "" {
		region := catalog.SameText(table.C(accountlisting.FieldPublicRegion), c.Region)
		if exact {
			region = sql.EQ(table.C(accountlisting.FieldPublicRegion), c.Region)
		}
		q.Where(region)
		result.label += " / " + c.Region
	}
	if c.Rank != "" {
		rank := catalog.RankMatches(table.C(accountlisting.FieldPublicRank), c.Rank)
		if exact {
			rank = sql.EQ(table.C(accountlisting.FieldPublicRank), c.Rank)
		}
		q.Where(rank)
		result.label += " / " + c.Rank
	}
	if c.Currency != "" {
		q.Where(sql.EQ(table.C(accountlisting.FieldPublicCurrency), c.Currency))
	}
	if c.MaxAmount > 0 {
		q.Where(sql.LTE(table.C(accountlisting.FieldPublicAmountMinor), c.MaxAmount))
	}
	// Select one immutable release using a subquery; never load all inventory IDs.
	latest, err := client.AccountListingRelease.Query().Where(func(selector *sql.Selector) { selector.Where(sql.In(selector.C(accountlistingrelease.FieldID), q)) }).Order(ent.Desc(accountlistingrelease.FieldCreatedAt), ent.Desc(accountlistingrelease.FieldID)).First(ctx)
	if ent.IsNotFound(err) {
		return result, nil
	}
	if err != nil {
		return result, err
	}
	if c.Currency != "" {
		result.label += " / " + c.Currency
	}
	if c.MaxAmount > 0 {
		result.label += " up to " + strconv.FormatInt(c.MaxAmount/100, 10) + "." + fmt.Sprintf("%02d", c.MaxAmount%100)
	}
	result.available = true
	result.listingID = latest.ListingID
	result.marker = releaseMarker(latest)
	result.fits = q
	return result, nil
}

// releaseMarker orders releases by age.
func releaseMarker(r *ent.AccountListingRelease) string {
	return matchRule + r.CreatedAt.UTC().Format("2006-01-02T15:04:05.000000000Z") + r.ID
}

// remember stores which accounts fit an alert now (card #928) and returns the
// marker of the newest one that did not fit at the last check, if any.
func remember(ctx context.Context, tx *ent.Tx, t *ent.AvailabilityTarget, fits *sql.Selector) (string, error) {
	gone := tx.AvailabilityMatch.Delete().Where(availabilitymatch.TargetIDEQ(t.ID))
	if fits == nil {
		_, err := gone.Exec(ctx)
		return "", err
	}
	_, err := gone.Where(func(s *sql.Selector) {
		s.Where(sql.NotIn(s.C(availabilitymatch.FieldListingID), fits.Clone().Select(fits.C(accountlisting.FieldID))))
	}).Exec(ctx)
	if err != nil {
		return "", err
	}
	// Read only accounts that are new to this alert, never the whole inventory.
	fresh, err := tx.AccountListingRelease.Query().Where(func(s *sql.Selector) {
		known := sql.Table(availabilitymatch.Table)
		s.Where(sql.And(
			sql.In(s.C(accountlistingrelease.FieldID), fits),
			sql.NotIn(s.C(accountlistingrelease.FieldListingID), sql.Select(known.C(availabilitymatch.FieldListingID)).From(known).Where(sql.EQ(known.C(availabilitymatch.FieldTargetID), t.ID))),
		))
	}).Order(ent.Desc(accountlistingrelease.FieldCreatedAt), ent.Desc(accountlistingrelease.FieldID)).Select(accountlistingrelease.FieldID, accountlistingrelease.FieldListingID, accountlistingrelease.FieldCreatedAt).All(ctx)
	if err != nil || len(fresh) == 0 {
		return "", err
	}
	// shortcut: one insert holds about 20,000 accounts, split it when one game sells that many.
	rows := make([]*ent.AvailabilityMatchCreate, len(fresh))
	for i, release := range fresh {
		rows[i] = tx.AvailabilityMatch.Create().SetTargetID(t.ID).SetListingID(release.ListingID)
	}
	return releaseMarker(fresh[0]), tx.AvailabilityMatch.CreateBulk(rows...).Exec(ctx)
}
func targetHref(origin string, t *ent.AvailabilityTarget) string {
	if t.Criteria != nil {
		return origin + "/accounts?slug=" + url.QueryEscape(t.Slug)
	}
	return origin + "/games/" + t.Slug + "/packages/" + t.PackageKey + "?variant=" + t.VariantKey
}
