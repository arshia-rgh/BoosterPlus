//go:build integration

package integration

import (
	"errors"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/authaudit"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// Card #374: migration 62 adds the game art approval, on for Mobile Legends only.
func TestGameArtMigrationStartupReadiness(t *testing.T) {
	ctx := t.Context()
	db := testDB(t)
	r := runner(t, db)
	if err := r.Apply(ctx, 61); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("schema61 must not start a schema62 application")
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated art approval must pass actual API/worker startup readiness:", err)
	}
	rows, err := db.QueryContext(ctx, "SELECT slug, art_approved FROM games")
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
		var approved bool
		if err = rows.Scan(&slug, &approved); err != nil {
			t.Fatal(err)
		}
		if approved != (slug == "mobile-legends") {
			t.Fatalf("%s art_approved = %v", slug, approved)
		}
		seen++
	}
	if rows.Err() != nil || seen != 6 {
		t.Fatal("installation games missing after migration", seen, rows.Err())
	}
	if err = r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "forward-only") {
		t.Fatal("art approval rollback must be refused:", err)
	}
	if _, err = db.ExecContext(ctx, "ALTER TABLE games MODIFY COLUMN art_approved INT NOT NULL DEFAULT 0"); err != nil {
		t.Fatal(err)
	}
	if err = database.Ready(ctx, db); err == nil || !strings.Contains(err.Error(), "games.art_approved") {
		t.Fatal("readiness must still reject schema drift:", err)
	}
}

func TestCatalogArtApprovalIsStaffOnlyAuditedAndPublic(t *testing.T) {
	f := authDB(t, nil)
	ctx := t.Context()
	p := catalogAdmin(t, f)
	store := catalog.New(f.client, f.service)
	draft, err := store.Create(ctx, p, "art-game", catalogConfig())
	if err != nil {
		t.Fatal(err)
	}
	if draft.ArtApproved {
		t.Fatal("a new game must start without approved art")
	}
	if draft, err = store.Mutate(ctx, p, draft.ID, "publish", catalog.Change{Revision: draft.Revision}); err != nil {
		t.Fatal(err)
	}
	var invalid *catalog.Invalid
	if _, err = store.Mutate(ctx, p, draft.ID, "art", catalog.Change{Revision: draft.Revision}); !errors.As(err, &invalid) {
		t.Fatal("an art action without a value was accepted", err)
	}
	yes := true
	_, customer := f.login(t, "art-customer@example.test")
	if _, err = store.Mutate(ctx, customer, draft.ID, "art", catalog.Change{Revision: draft.Revision, ArtApproved: &yes}); err == nil {
		t.Fatal("a customer approved game art")
	}
	approved, err := store.Mutate(ctx, p, draft.ID, "art", catalog.Change{Revision: draft.Revision, ArtApproved: &yes})
	if err != nil || !approved.ArtApproved || approved.Revision != draft.Revision+1 {
		t.Fatal("art", approved, err)
	}
	if _, err = store.Mutate(ctx, p, draft.ID, "art", catalog.Change{Revision: draft.Revision, ArtApproved: &yes}); !errors.Is(err, catalog.ErrConflict) {
		t.Fatal("stale art approval accepted", err)
	}
	audit, err := f.client.AuthAudit.Query().Where(authaudit.ActionEQ("catalog.art"), authaudit.TargetIDEQ(draft.ID)).Only(ctx)
	if err != nil || audit.ActorID != p.User.ID || audit.Metadata["art_approved"] != "true" || audit.Metadata["previous_art_approved"] != "false" {
		t.Fatal("art approval missing from the staff audit", audit, err)
	}

	// Public reads see it at once, without a publish.
	public, err := store.List(ctx, nil, false, "")
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, g := range public.Games {
		if g.Slug == "art-game" {
			found = g.ArtApproved
		}
	}
	if !found {
		t.Fatal("public listing must carry the approval without a publish")
	}
	release, err := store.Published(ctx, "art-game")
	if err != nil || !release.ArtApproved {
		t.Fatal("public game must carry the approval", release.ArtApproved, err)
	}
	staff, err := store.StaffList(ctx, p, catalog.StaffFilters{Search: "art-game"})
	if err != nil || len(staff.Games) != 1 || !staff.Games[0].ArtApproved {
		t.Fatal("staff list must show the approval", staff, err)
	}

	no := false
	withdrawn, err := store.Mutate(ctx, p, draft.ID, "art", catalog.Change{Revision: approved.Revision, ArtApproved: &no})
	if err != nil || withdrawn.ArtApproved {
		t.Fatal("withdraw", withdrawn, err)
	}
	if release, err = store.Published(ctx, "art-game"); err != nil || release.ArtApproved {
		t.Fatal("a withdrawn approval must leave the public game at once", err)
	}
	// Approval makes publisher art public at once: like publish, it needs a
	// recent factor.
	f.clock.Add(601)
	if _, err = store.Mutate(ctx, p, draft.ID, "art", catalog.Change{Revision: withdrawn.Revision, ArtApproved: &yes}); !errors.Is(err, identity.ErrRecent) {
		t.Fatal("art approval without a recent factor", err)
	}
}
