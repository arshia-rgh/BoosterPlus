package resale

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"strconv"
	"strings"
	"time"

	"entgo.io/ent/dialect/sql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlistingrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/predicate"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
)

// BrowseFilters selects published account metadata, with an explicit currency for price comparisons.
type BrowseFilters struct{ After, Slug, Region, Rank, Search, Currency, MaxMinor, Sort string }

type listingCursor struct {
	Version   int       `json:"v"`
	Filters   string    `json:"f"`
	ID        string    `json:"id"`
	CreatedAt time.Time `json:"t"`
	Amount    int64     `json:"p"`
}

func (f BrowseFilters) validate() error {
	if !text(f.Slug, 0, 80) || !text(f.Region, 0, 80) || !text(f.Rank, 0, 80) || !text(f.Search, 0, 120) || len(f.After) > 1024 {
		return ErrInvalid
	}
	if f.Currency != "" && !currencyCode.MatchString(f.Currency) {
		return ErrInvalid
	}
	if f.MaxMinor != "" && (!minorAmount.MatchString(f.MaxMinor) || f.Currency == "") {
		return ErrInvalid
	}
	switch f.Sort {
	case "", "newest":
	case "price_asc", "price_desc":
		if f.Currency == "" {
			return ErrInvalid
		}
	default:
		return ErrInvalid
	}
	return nil
}
func (f BrowseFilters) fingerprint() string {
	sum := sha256.Sum256([]byte(strings.Join([]string{f.Slug, f.Region, f.Rank, f.Search, f.Currency, f.MaxMinor, f.Sort}, "\x00")))
	return hex.EncodeToString(sum[:])
}
func (f BrowseFilters) cursor() (listingCursor, error) {
	var c listingCursor
	if f.After == "" {
		return c, nil
	}
	if f.Sort == "" {
		if !validID(f.After) {
			return c, ErrInvalid
		}
		c.ID = f.After
		return c, nil
	}
	raw, err := base64.RawURLEncoding.DecodeString(f.After)
	if err != nil {
		return c, ErrInvalid
	}
	if err = json.Unmarshal(raw, &c); err != nil || c.Version != 1 || c.Filters != f.fingerprint() || !validID(c.ID) {
		return c, ErrInvalid
	}
	if f.Sort == "newest" && c.CreatedAt.IsZero() {
		return c, ErrInvalid
	}
	if f.Sort != "newest" && (c.Amount < 1 || c.Amount > 999999999999) {
		return c, ErrInvalid
	}
	return c, nil
}
func (f BrowseFilters) next(row *ent.AccountListing) (string, error) {
	if f.Sort == "" {
		return row.ID, nil
	}
	raw, err := json.Marshal(listingCursor{Version: 1, Filters: f.fingerprint(), ID: row.ID, CreatedAt: row.CreatedAt, Amount: browseAmount(row)})
	if err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(raw), nil
}
func (f BrowseFilters) constrain(q *ent.AccountListingQuery, c listingCursor) error {
	if f.Slug != "" {
		q.Where(accountlisting.SlugEQ(f.Slug))
	}
	if f.Region != "" {
		q.Where(func(s *sql.Selector) { s.Where(catalog.SameText(s.C(accountlisting.FieldPublicRegion), f.Region)) })
	}
	if f.Rank != "" {
		q.Where(func(s *sql.Selector) { s.Where(catalog.RankMatches(s.C(accountlisting.FieldPublicRank), f.Rank)) })
	}
	if f.Search != "" {
		q.Where(searched(f.Search))
	}
	if f.Currency != "" {
		q.Where(accountlisting.PublicCurrencyEQ(f.Currency))
	}
	if f.MaxMinor != "" {
		amount, err := strconv.ParseInt(f.MaxMinor, 10, 64)
		if err != nil {
			return ErrInvalid
		}
		q.Where(effective("<=", amount))
	}
	switch f.Sort {
	case "newest":
		q.Order(ent.Desc(accountlisting.FieldCreatedAt), ent.Asc(accountlisting.FieldID))
		if c.ID != "" {
			q.Where(accountlisting.Or(accountlisting.CreatedAtLT(c.CreatedAt), accountlisting.And(accountlisting.CreatedAtEQ(c.CreatedAt), accountlisting.IDGT(c.ID))))
		}
	case "price_asc", "price_desc":
		// The browse key is the discounted total kept by the discount job; NULL
		// means the published amount. It orders and filters, it never prices.
		direction, beyond := "ASC", ">"
		if f.Sort == "price_desc" {
			direction, beyond = "DESC", "<"
		}
		q.Order(func(s *sql.Selector) {
			s.OrderExpr(sql.Expr("COALESCE(" + s.C(accountlisting.FieldBrowseAmountMinor) + "," + s.C(accountlisting.FieldPublicAmountMinor) + ") " + direction))
		}, ent.Asc(accountlisting.FieldID))
		if c.ID != "" {
			q.Where(accountlisting.Or(effective(beyond, c.Amount), accountlisting.And(effective("=", c.Amount), accountlisting.IDGT(c.ID))))
		}
	default:
		q.Order(ent.Asc(accountlisting.FieldID))
		if c.ID != "" {
			q.Where(accountlisting.IDGT(c.ID))
		}
	}
	return nil
}

// BrowseFiltered applies all price and metadata filters before stable keyset pagination.
// Cursors are public reading positions, not authority or a snapshot reservation.
func (s *Store) BrowseFiltered(ctx context.Context, f BrowseFilters) ([]PublicListing, string, error) {
	result := []PublicListing{}
	if err := f.validate(); err != nil {
		return result, "", err
	}
	cursor, err := f.cursor()
	if err != nil {
		return result, "", err
	}
	q := s.client.AccountListing.Query().Where(accountlisting.StateEQ("published")).Limit(25)
	if err = f.constrain(q, cursor); err != nil {
		return result, "", err
	}
	rows, err := q.All(ctx)
	if err != nil {
		return result, "", err
	}
	next := ""
	if len(rows) > 24 {
		next, err = f.next(rows[23])
		if err != nil {
			return result, "", err
		}
		rows = rows[:24]
	}
	set, err := discounts.Load(ctx, s.client, s.instant())
	if err != nil {
		return result, "", err
	}
	// One read for the page's releases and one availability check per game.
	releases, available := map[string]*ent.AccountListingRelease{}, map[string]bool{}
	if len(rows) > 0 {
		ids := make([]string, len(rows))
		for i, row := range rows {
			ids[i] = row.CurrentRelease
		}
		found, e := s.client.AccountListingRelease.Query().Where(accountlistingrelease.IDIn(ids...)).All(ctx)
		if e != nil {
			return result, "", e
		}
		for _, release := range found {
			releases[release.ID] = release
		}
	}
	for _, row := range rows {
		var value PublicListing
		var e error
		if release := releases[row.CurrentRelease]; release == nil || release.ListingID != row.ID {
			// A missing release keeps the single read's own error.
			value, e = publicListing(ctx, s.client, row)
		} else {
			open, known := available[row.GameID]
			if !known {
				if open, e = accountsAvailable(ctx, s.client, row.GameID); e != nil {
					return result, next, e
				}
				available[row.GameID] = open
			}
			value, _, e = projectRelease(row, release, open)
		}
		if e != nil {
			return result, next, e
		}
		value, _, e = pricedListing(ctx, s.client, set, row, value)
		if e != nil {
			return result, next, e
		}
		if value.State == "published" {
			result = append(result, value)
		}
	}
	return result, next, nil
}

// browseAmount is the effective public total used for ordering.
func browseAmount(row *ent.AccountListing) int64 {
	if row.BrowseAmountMinor != nil {
		return *row.BrowseAmountMinor
	}
	return row.PublicAmountMinor
}

// searched looks in the title and in the released skin names and attributes,
// where sellers name heroes. Only the published release is read.
func searched(term string) predicate.AccountListing {
	like := "%" + catalog.LikeText(strings.TrimSpace(term)) + "%"
	return func(s *sql.Selector) {
		release := sql.Table(accountlistingrelease.Table)
		words := "LOWER(CAST(JSON_EXTRACT(" + release.C(accountlistingrelease.FieldData) + ",'$.skin_collection.groups[*].names','$.attributes[*].value') AS CHAR)) LIKE ?"
		s.Where(sql.Or(
			sql.ExprP("LOWER("+s.C(accountlisting.FieldPublicTitle)+") LIKE ?", like),
			// Tied to its account: an uncorrelated subquery reads every release ever published.
			sql.Exists(sql.Select(release.C(accountlistingrelease.FieldID)).From(release).Where(sql.And(sql.ColumnsEQ(release.C(accountlistingrelease.FieldID), s.C(accountlisting.FieldCurrentRelease)), sql.ExprP(words, like)))),
		))
	}
}

// effective compares the effective browse total; op is one of <=, <, >, =.
func effective(op string, amount int64) predicate.AccountListing {
	return func(s *sql.Selector) {
		s.Where(sql.ExprP("COALESCE("+s.C(accountlisting.FieldBrowseAmountMinor)+","+s.C(accountlisting.FieldPublicAmountMinor)+") "+op+" ?", amount))
	}
}
