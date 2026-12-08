//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"os"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

func TestInstallationCatalogDraftsArePrivateAndUseExistingArtwork(t *testing.T) {
	f := authDB(t, nil)
	ctx := t.Context()
	staff := catalogAdmin(t, f)
	store := catalog.New(f.client, f.service)
	listing, err := store.StaffList(ctx, staff, catalog.StaffFilters{State: "draft"})
	if err != nil || len(listing.Games) != 6 {
		t.Fatal("six installation drafts", listing, err)
	}
	expected := map[string]string{
		"mobile-legends": "mlbb-1536.jpg", "world-of-warcraft": "wow-1536.jpg",
		"league-of-legends": "lol-1536.jpg", "valorant": "valorant-1536.png",
		"dota-2": "dota-1536.jpg", "wild-rift": "wildrift-1536.jpg",
	}
	for _, row := range listing.Games {
		draft, draftErr := store.Draft(ctx, staff, row.ID)
		if draftErr != nil {
			t.Fatal(draftErr)
		}
		suffix, exists := expected[draft.Slug]
		c := draft.Configuration
		if !exists || c.Asset != "/catalog-assets/game-"+suffix || c.AssetAlt == "" || c.HeroLayout == nil || c.Reviewed || draft.Published || draft.Archived {
			t.Fatalf("unsafe or incomplete installation draft: %+v", draft)
		}
		if _, assetErr := os.Stat("../../../frontend/public" + c.Asset); assetErr != nil {
			t.Fatal("missing public artwork", assetErr)
		}
		if issues := catalog.ValidateConfiguration(c, false); len(issues) != 0 {
			t.Fatal("invalid editable draft", issues)
		}
		if issues := catalog.ValidateConfiguration(c, true); len(issues) == 0 {
			t.Fatal("unreviewed starter passed publication")
		}
		if _, publishErr := store.Mutate(ctx, staff, draft.ID, "publish", catalog.Change{Revision: draft.Revision}); publishErr == nil {
			t.Fatal("starter published")
		}
		if _, publicErr := store.Published(ctx, draft.Slug); publicErr == nil {
			t.Fatal("private draft leaked")
		}
		if draft.Slug != "mobile-legends" {
			if len(c.Services)+len(c.References)+len(c.Packages)+len(c.FAQs) != 0 {
				t.Fatal("invented game configuration")
			}
			for _, service := range catalog.Capabilities(c, false) {
				if service.State != "off" {
					t.Fatal("starter offers a service")
				}
			}
		}
	}
	public, err := store.List(ctx, nil, false, "")
	if err != nil || len(public.Games) != 0 {
		t.Fatal("starter visibility", err)
	}
	_, customer := f.login(t, "seed-customer@example.test")
	if _, err = store.StaffList(ctx, customer, catalog.StaffFilters{}); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("customer accessed drafts", err)
	}
	if err = runner(t, f.db).Apply(ctx, 0); err != nil {
		t.Fatal("repeat seed migration", err)
	}
}

func TestCatalogDraftUpgradePreservesOperatorWorkAndRollback(t *testing.T) {
	for _, published := range []bool{false, true} {
		name := "edited draft"
		if published {
			name = "published catalog"
		}
		t.Run(name, func(t *testing.T) {
			db := testDB(t)
			r := runner(t, db)
			ctx := t.Context()
			if err := r.Apply(ctx, 38); err != nil {
				t.Fatal(err)
			}
			executeSQL(t, db, `UPDATE games SET version=7,published=?,configuration=JSON_SET(configuration,'$.description','Owner-edited terms') WHERE slug='mobile-legends'`, published)
			executeSQL(t, db, `INSERT INTO games(id,slug,name,configuration,version,published,archived,current_release,created_at) VALUES ('existing-wow','world-of-warcraft','Owner catalog','{"owner":"data"}',9,?,TRUE,'existing-release',UTC_TIMESTAMP(6))`, published)
			query := "SELECT id,slug,name,configuration,version,published,paused,archived,current_release FROM games WHERE slug IN ('mobile-legends','world-of-warcraft') ORDER BY id"
			before := upgradeDigest(t, db, query)
			// Qualify the seed's own reversible boundary before migration 41.
			if err := r.Apply(ctx, 39); err != nil {
				t.Fatal(err)
			}
			if after := upgradeDigest(t, db, query); after != before {
				t.Fatal("migration overwrote operator work")
			}
			executeSQL(t, db, `UPDATE games SET version=2,configuration=JSON_SET(configuration,'$.description','Edited after seed') WHERE slug='valorant'`)
			all := "SELECT id,slug,name,configuration,version,published,paused,archived,current_release FROM games ORDER BY id"
			saved := upgradeDigest(t, db, all)
			if err := r.Down(ctx, 1); err != nil {
				t.Fatal(err)
			}
			if after := upgradeDigest(t, db, all); after != saved {
				t.Fatal("rollback removed or rewrote catalogs")
			}
			if err := r.Apply(ctx, 0); err != nil {
				t.Fatal(err)
			}
			if after := upgradeDigest(t, db, all); after != saved {
				t.Fatal("reapply rewrote retained drafts")
			}
			if err := database.Ready(ctx, db); err != nil {
				t.Fatal(err)
			}
		})
	}
}

func TestCatalogSeedOnlyChangesUntouchedMLBBArtwork(t *testing.T) {
	db := testDB(t)
	r := runner(t, db)
	ctx := t.Context()
	if err := r.Apply(ctx, 38); err != nil {
		t.Fatal(err)
	}
	var original []byte
	if err := db.QueryRowContext(ctx, "SELECT configuration FROM games WHERE slug='mobile-legends'").Scan(&original); err != nil {
		t.Fatal(err)
	}
	var before catalog.Configuration
	if err := json.Unmarshal(original, &before); err != nil {
		t.Fatal(err)
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	var updated []byte
	var revision int
	if err := db.QueryRowContext(ctx, "SELECT configuration,version FROM games WHERE slug='mobile-legends'").Scan(&updated, &revision); err != nil {
		t.Fatal(err)
	}
	var after catalog.Configuration
	if err := json.Unmarshal(updated, &after); err != nil {
		t.Fatal(err)
	}
	after.Asset, after.AssetAlt, after.HeroLayout = before.Asset, before.AssetAlt, before.HeroLayout
	beforeJSON, err := json.Marshal(before)
	if err != nil {
		t.Fatal(err)
	}
	afterJSON, err := json.Marshal(after)
	if err != nil {
		t.Fatal(err)
	}
	if string(beforeJSON) != string(afterJSON) || revision != 2 {
		t.Fatal("existing MLBB form changed or revision not advanced")
	}
}

// Card #370: one published game in each availability state the storefront
// classifier (frontend/app/catalog/game-state.ts) reads from the public
// listing: several, one, paused (every service, and the whole game) and not
// open (news only, and every service off).
func TestCatalogSeedPublishesOneGameInEachAvailabilityState(t *testing.T) {
	f := authDB(t, nil)
	ctx := t.Context()
	staff := catalogAdmin(t, f)
	store := catalog.New(f.client, f.service)
	drafts, err := store.StaffList(ctx, staff, catalog.StaffFilters{State: "draft"})
	if err != nil {
		t.Fatal(err)
	}
	ids := map[string]string{}
	for _, row := range drafts.Games {
		ids[row.Slug] = row.ID
	}
	policy := func(states map[string]string) *catalog.Discovery {
		var result []catalog.CapabilityPolicy
		for _, service := range []string{"boost", "accounts", "shop", "news"} {
			state := states[service]
			if state == "" {
				state = "off"
			}
			reason := ""
			if state == "paused" {
				reason = "Paused for maintenance."
			}
			result = append(result, catalog.CapabilityPolicy{Service: service, State: state, Reason: reason})
		}
		return &catalog.Discovery{Capabilities: result}
	}
	seeds := []struct {
		slug   string
		states map[string]string
		pause  bool
	}{
		{"mobile-legends", map[string]string{"boost": "active", "shop": "active"}, false},
		{"dota-2", map[string]string{"boost": "active", "news": "active"}, false},
		{"league-of-legends", map[string]string{"boost": "paused", "shop": "paused"}, false},
		{"valorant", map[string]string{"boost": "active"}, true},
		{"wild-rift", map[string]string{"news": "active"}, false},
		{"world-of-warcraft", nil, false},
	}
	for _, seed := range seeds {
		draft, draftErr := store.Draft(ctx, staff, ids[seed.slug])
		if draftErr != nil {
			t.Fatal(seed.slug, draftErr)
		}
		config := draft.Configuration
		if seed.states != nil {
			// A synthetic reviewed offering so the release validates; the game
			// keeps its own name and art.
			offering := catalogConfig()
			offering.Name, offering.Description = config.Name, config.Description
			offering.Asset, offering.AssetAlt, offering.HeroLayout = config.Asset, config.AssetAlt, config.HeroLayout
			config = offering
		}
		config.Reviewed = true
		config.Discovery = policy(seed.states)
		saved, saveErr := store.Mutate(ctx, staff, draft.ID, "save", catalog.Change{Revision: draft.Revision, Configuration: config})
		if saveErr != nil {
			t.Fatal(seed.slug, saveErr)
		}
		published, publishErr := store.Mutate(ctx, staff, saved.ID, "publish", catalog.Change{Revision: saved.Revision})
		if publishErr != nil {
			var invalid *catalog.Invalid
			if errors.As(publishErr, &invalid) {
				t.Fatalf("%s %v %+v", seed.slug, publishErr, invalid.Issues)
			}
			t.Fatal(seed.slug, publishErr)
		}
		if seed.pause {
			if _, pauseErr := store.Mutate(ctx, staff, published.ID, "pause", catalog.Change{Revision: published.Revision}); pauseErr != nil {
				t.Fatal(seed.slug, pauseErr)
			}
		}
	}
	public, err := store.List(ctx, nil, false, "")
	if err != nil || len(public.Games) != len(seeds) {
		t.Fatal("public listing", len(public.Games), err)
	}
	want := map[string]struct {
		paused bool
		states string // boost, accounts, shop, news
	}{
		"mobile-legends":    {false, "active off active off"}, // several
		"dota-2":            {false, "active off off active"}, // one (news never counts)
		"league-of-legends": {false, "paused off paused off"}, // every service paused
		"valorant":          {true, "paused off off off"},     // paused as a whole
		"wild-rift":         {false, "off off off active"},    // news only: not open
		"world-of-warcraft": {false, "off off off off"},       // not open
	}
	for _, game := range public.Games {
		var states []string
		for _, capability := range game.Capabilities {
			states = append(states, capability.State)
		}
		expected, ok := want[game.Slug]
		if got := strings.Join(states, " "); !ok || game.Paused != expected.paused || got != expected.states {
			t.Fatalf("%s: paused=%v capabilities=%q", game.Slug, game.Paused, got)
		}
	}
}
