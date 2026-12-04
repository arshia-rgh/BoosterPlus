// Package platformstats reads only public catalog facts and qualified aggregates.
package platformstats

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strings"
	"time"

	entsql "entgo.io/ent/dialect/sql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlistingrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shortcache"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/sitecontent"
)

// Figures exposes attained lower bounds. Zero and unqualified samples have no floor.
type Figures struct {
	AsOf           time.Time `json:"as_of"`
	StaleAt        time.Time `json:"stale_at"`
	GameID         string    `json:"game_id,omitempty"`
	ReleaseID      string    `json:"release_id,omitempty"`
	OfferFloor     int       `json:"offer_floor,omitempty"`
	RegionFloor    int       `json:"region_floor,omitempty"`
	RegionExamples []string  `json:"region_examples"`
	Services       []string  `json:"services"`
	// ServiceFloors lets a service card state the size of its own shelf.
	ServiceFloors ServiceFloors `json:"service_floors"`
	Support24     bool          `json:"support_24_7"`
	Activity      *Activity     `json:"activity,omitempty"`
}

// ServiceFloors are attained lower bounds for each active service's own offers.
// News has none: articles are not inventory.
type ServiceFloors struct {
	Boost    int `json:"boost,omitempty"`
	Shop     int `json:"shop,omitempty"`
	Accounts int `json:"accounts,omitempty"`
}

// Store reads catalog and activity snapshots using the configured public shop visibility.
type Store struct {
	client *ent.Client
	shop   *shop.Store

	// kept answers the HTTP reads: the same milestones for every visitor.
	// Nil (tests, fixtures) reads live.
	kept *shortcache.Cache[Figures]
}

// New binds a figures store to the same database and shop store used by browsing.
func New(client *ent.Client, store *shop.Store) *Store { return &Store{client: client, shop: store} }

// Cached lets each process answer the HTTP reads from one snapshot per scope
// for ttl, far inside the five minutes a snapshot stays fresh for clients.
func (s *Store) Cached(ttl time.Duration) *Store {
	s.kept = shortcache.New[Figures](ttl)
	return s
}

// Register keeps the old metrics contracts independently usable.
func (s *Store) Register(auth *identity.Service) func(*http.ServeMux) {
	return func(mux *http.ServeMux) {
		handler := auth.ProtectRate("", "public-figures", 60, time.Minute, func(w http.ResponseWriter, r *http.Request, _ *identity.Principal) error {
			w.Header().Set("Cache-Control", "no-store")
			slug := r.PathValue("slug")
			// Only published game slugs produce a value, so the keys stay bounded.
			out, err := s.kept.Get(r.Context(), slug, func(ctx context.Context) (Figures, error) { return s.Read(ctx, slug, time.Now()) })
			if errors.Is(err, sql.ErrNoRows) {
				http.NotFound(w, r)
				return nil
			}
			if err != nil {
				return err
			}
			w.Header().Set("Content-Type", "application/json")
			return json.NewEncoder(w).Encode(out)
		})
		mux.HandleFunc("GET /api/v1/site/figures", handler)
		mux.HandleFunc("GET /api/v1/catalog/games/{slug}/figures", handler)
	}
}

// Read binds each displayed number to one database snapshot. No catalog browse
// pagination, supplier access or mutable editorial drafts participate in the read.
func (s *Store) Read(ctx context.Context, slug string, now time.Time) (Figures, error) {
	ctx, cancel := context.WithTimeout(ctx, 4*time.Second)
	defer cancel()
	now = now.UTC()
	out := Figures{AsOf: now, StaleAt: now.Add(5 * time.Minute), RegionExamples: []string{}, Services: []string{}}
	tx, err := s.client.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelRepeatableRead})
	if err != nil {
		return Figures{}, err
	}
	scope, err := catalogScope(ctx, tx, slug, &out)
	if err == nil {
		var offers int
		var regions []string
		offers, regions, err = s.shop.CatalogFigures(ctx, tx, scope.shopGames)
		if err == nil {
			var accounts int
			accounts, err = accountOffers(ctx, tx, scope.accountGames)
			out.OfferFloor = floor(scope.boosts + offers + accounts)
			out.ServiceFloors = ServiceFloors{Boost: floor(scope.boosts), Shop: floor(offers), Accounts: floor(accounts)}
			out.RegionFloor = floor(len(regions))
			out.RegionExamples = append(out.RegionExamples, regions[:min(3, len(regions))]...)
		}
	}
	// Support hours are a site-wide fact from the published terms, shown on the
	// homepage and on every active game page alike.
	if err == nil {
		var legal sitecontent.View
		legal, err = sitecontent.Published(ctx, tx.Client(), "legal")
		if err == nil {
			terms, present := legal.Data["text"].(string)
			out.Support24 = present && legal.ReleaseID != "" && supportAroundClock(terms)
		}
	}
	if err != nil {
		return Figures{}, errors.Join(err, tx.Rollback())
	}
	if err = tx.Commit(); err != nil {
		return Figures{}, err
	}
	if slug == "" {
		// A failed or unpublished private reporting policy cannot turn a good
		// public catalog snapshot into a false zero or an unavailable storefront.
		if activity, activityErr := s.readActivity(ctx, now); activityErr == nil {
			out.Activity = activity
		}
	}
	return out, nil
}

type scope struct {
	boosts       int
	shopGames    []string
	accountGames []string
}

func catalogScope(ctx context.Context, tx *ent.Tx, slug string, out *Figures) (result scope, err error) {
	query := `SELECT g.id,g.current_release,r.configuration FROM games g
 JOIN catalog_releases r ON r.id=g.current_release AND r.game_id=g.id
 WHERE g.published=1 AND g.paused=0 AND g.archived=0`
	var args []any
	if slug != "" {
		query += " AND g.slug=?"
		args = append(args, slug)
	}
	rows, err := tx.QueryContext(ctx, query, args...)
	if err != nil {
		return result, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	for rows.Next() {
		var id, release string
		var raw []byte
		if err = rows.Scan(&id, &release, &raw); err != nil {
			break
		}
		var cfg catalog.Configuration
		if err = json.Unmarshal(raw, &cfg); err != nil {
			break
		}
		for _, c := range catalog.Capabilities(cfg, false) {
			if c.State != "active" {
				continue
			}
			if !slices.Contains(out.Services, c.Service) {
				out.Services = append(out.Services, c.Service)
			}
			switch c.Service {
			case "boost":
				result.boosts += len(cfg.Services) + len(cfg.Packages)
			case "shop":
				result.shopGames = append(result.shopGames, id)
			case "accounts":
				result.accountGames = append(result.accountGames, id)
			}
		}
		if slug != "" {
			out.GameID = id
			out.ReleaseID = release
		}
	}
	err = errors.Join(err, rows.Err())
	if err == nil && slug != "" && len(out.Services) == 0 {
		return result, sql.ErrNoRows
	}
	// The browse order is a presentation contract across games, irrespective
	// of the order in which their catalog rows happen to be returned.
	services := out.Services
	out.Services = []string{}
	for _, key := range []string{"boost", "accounts", "shop", "news"} {
		if slices.Contains(services, key) {
			out.Services = append(out.Services, key)
		}
	}
	return result, err
}

func accountOffers(ctx context.Context, tx *ent.Tx, ids []string) (int, error) {
	if len(ids) == 0 {
		return 0, nil
	}
	return tx.AccountListing.Query().Where(accountlisting.GameIDIn(ids...), accountlisting.StateEQ("published"), func(s *entsql.Selector) {
		r := entsql.Table(accountlistingrelease.Table)
		s.Where(entsql.Exists(entsql.Select(r.C(accountlistingrelease.FieldID)).From(r).Where(entsql.And(
			entsql.ColumnsEQ(r.C(accountlistingrelease.FieldListingID), s.C(accountlisting.FieldID)),
			entsql.ColumnsEQ(r.C(accountlistingrelease.FieldID), s.C(accountlisting.FieldCurrentRelease)),
		))))
	}).Count(ctx)
}

// floor chooses an attained milestone. Large counts use 1, 1.5, 2, 2.5 and
// 5 multiples of each power of ten, without multiplication past the count.
func floor(count int) int {
	if count < 100 {
		for _, n := range []int{50, 25, 10, 5, 1} {
			if count >= n {
				return n
			}
		}
		return 0
	}
	scale := 100
	for scale <= count/10 {
		scale *= 10
	}
	step := scale / 10
	for _, n := range []int{50, 25, 20, 15} {
		if count/step >= n {
			return step * n
		}
	}
	return scale
}

func supportAroundClock(terms string) bool {
	for _, sentence := range strings.FieldsFunc(terms, func(r rune) bool { return r == '.' || r == '\n' }) {
		switch strings.TrimSpace(sentence) {
		case "Our support is available 24/7", "Support and fulfillment teams operate 24/7", "Our support team responds around the clock, and our boosting, shop, account and other offered service teams process orders 24/7":
			return true
		}
	}
	return false
}
