//go:build integration

package integration

import (
	"errors"
	"fmt"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/authaudit"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
)

// Card #371: migration 61 adds the owner-set game order, Mobile Legends first.
func TestGameOrderMigrationStartupReadiness(t *testing.T) {
	ctx := t.Context()
	db := testDB(t)
	r := runner(t, db)
	if err := r.Apply(ctx, 60); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("schema60 must not start a schema61 application")
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated game order must pass actual API/worker startup readiness:", err)
	}
	rows, err := db.QueryContext(ctx, "SELECT slug, display_order FROM games")
	if err != nil {
		t.Fatal(err)
	}
	defer func() {
		if closeErr := rows.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	}()
	seen := 0
	for rows.Next() {
		var slug string
		var order int
		if err = rows.Scan(&slug, &order); err != nil {
			t.Fatal(err)
		}
		if want := map[bool]int{true: 1, false: 100}[slug == "mobile-legends"]; order != want {
			t.Fatalf("%s display_order = %d, want %d", slug, order, want)
		}
		seen++
	}
	if rows.Err() != nil || seen != 6 {
		t.Fatal("installation games missing after migration", seen, rows.Err())
	}
	if err = r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "forward-only") {
		t.Fatal("game order rollback must be refused:", err)
	}
	if _, err = db.ExecContext(ctx, "ALTER TABLE games MODIFY COLUMN display_order BIGINT NOT NULL DEFAULT 100"); err != nil {
		t.Fatal(err)
	}
	if err = database.Ready(ctx, db); err == nil || !strings.Contains(err.Error(), "games.display_order") {
		t.Fatal("readiness must still reject schema drift:", err)
	}
}

func TestCatalogPositionPagingAndStaffLiveState(t *testing.T) {
	f := authDB(t, nil)
	ctx := t.Context()
	p := catalogAdmin(t, f)
	store := catalog.New(f.client, f.service)
	ids := map[string]string{}
	for i := range 55 {
		slug := fmt.Sprintf("order-g%02d", i)
		draft, err := store.Create(ctx, p, slug, catalogConfig())
		if err != nil {
			t.Fatal(err)
		}
		if draft.DisplayOrder != 100 {
			t.Fatal("new game must follow the lead by default", draft.DisplayOrder)
		}
		if _, err = store.Mutate(ctx, p, draft.ID, "publish", catalog.Change{Revision: draft.Revision}); err != nil {
			t.Fatal(err)
		}
		ids[slug] = draft.ID
	}
	last, err := store.Draft(ctx, p, ids["order-g54"])
	if err != nil {
		t.Fatal(err)
	}
	for _, bad := range []int{0, 1000} {
		var invalid *catalog.Invalid
		if _, err = store.Mutate(ctx, p, last.ID, "position", catalog.Change{Revision: last.Revision, DisplayOrder: bad}); !errors.As(err, &invalid) {
			t.Fatal("out-of-range position accepted", bad, err)
		}
	}
	_, customer := f.login(t, "order-customer@example.test")
	if _, err = store.Mutate(ctx, customer, last.ID, "position", catalog.Change{Revision: last.Revision, DisplayOrder: 2}); err == nil {
		t.Fatal("customer changed the game order")
	}
	moved, err := store.Mutate(ctx, p, last.ID, "position", catalog.Change{Revision: last.Revision, DisplayOrder: 2})
	if err != nil || moved.DisplayOrder != 2 || moved.Revision != last.Revision+1 {
		t.Fatal("position", moved, err)
	}
	if _, err = store.Mutate(ctx, p, last.ID, "position", catalog.Change{Revision: last.Revision, DisplayOrder: 3}); !errors.Is(err, catalog.ErrConflict) {
		t.Fatal("stale position accepted", err)
	}
	audit, err := f.client.AuthAudit.Query().Where(authaudit.ActionEQ("catalog.position"), authaudit.TargetIDEQ(last.ID)).Only(ctx)
	if err != nil || audit.ActorID != p.User.ID || audit.Metadata["display_order"] != "2" || audit.Metadata["previous_display_order"] != "100" {
		t.Fatal("position missing from the staff audit", audit, err)
	}

	// Paging keeps the slug cursor: every game exactly once, whatever its order.
	count := map[string]int{}
	after, pages := "", 0
	for {
		page, listErr := store.List(ctx, nil, false, after)
		if listErr != nil {
			t.Fatal(listErr)
		}
		pages++
		for _, g := range page.Games {
			count[g.Slug]++
			if g.Slug == "order-g54" && g.DisplayOrder != 2 {
				t.Fatal("position must take effect without a publish", g.DisplayOrder)
			}
		}
		if page.Next == "" {
			break
		}
		after = page.Next
	}
	if pages != 2 || len(count) != 55 {
		t.Fatal("paging lost games", pages, len(count))
	}
	for slug, n := range count {
		if n != 1 {
			t.Fatal("paging repeated a game", slug, n)
		}
	}

	// An unpublished capability change: the staff list shows live and draft apart.
	first, err := store.Draft(ctx, p, ids["order-g00"])
	if err != nil {
		t.Fatal(err)
	}
	c := first.Configuration
	c.Discovery = &catalog.Discovery{Capabilities: []catalog.CapabilityPolicy{{Service: "boost", State: "off"}, {Service: "accounts", State: "off"}, {Service: "shop", State: "off"}, {Service: "news", State: "off"}}}
	if _, err = store.Mutate(ctx, p, first.ID, "save", catalog.Change{Revision: first.Revision, Configuration: c}); err != nil {
		t.Fatal(err)
	}
	staff, err := store.StaffList(ctx, p, catalog.StaffFilters{Search: "order-g00"})
	if err != nil || len(staff.Games) != 1 {
		t.Fatal(staff, err)
	}
	state := func(policies []catalog.CapabilityPolicy) string {
		for _, policy := range policies {
			if policy.Service == "boost" {
				return policy.State
			}
		}
		return ""
	}
	if row := staff.Games[0]; state(row.Capabilities) != "off" || state(row.LiveCapabilities) != "active" {
		t.Fatal("staff list must show the draft and the published release separately", row.Capabilities, row.LiveCapabilities)
	}
	public, err := store.List(ctx, nil, false, "")
	if err != nil || public.Games[0].Slug != "order-g00" || state(public.Games[0].Capabilities) != "active" || public.Games[0].LiveCapabilities != nil {
		t.Fatal("public listing must read the release only", err)
	}
	unpublished, err := store.StaffList(ctx, p, catalog.StaffFilters{Search: "mobile-legends"})
	if err != nil || len(unpublished.Games) != 1 || unpublished.Games[0].LiveCapabilities != nil || unpublished.Games[0].DisplayOrder != 1 {
		t.Fatal("a never-published game has no live state", unpublished, err)
	}
}
