//go:build integration

package integration

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
)

// Card #466: migration 63 adds the homepage stage-view counts.
func TestHomeViewMigrationStartupReadiness(t *testing.T) {
	ctx := t.Context()
	db := testDB(t)
	r := runner(t, db)
	if err := r.Apply(ctx, 62); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("schema62 must not start a schema63 application")
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated home views must pass actual API/worker startup readiness:", err)
	}
	if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "forward-only") {
		t.Fatal("home views rollback must be refused:", err)
	}
	executeSQL(t, db, "ALTER TABLE home_game_views MODIFY COLUMN views INT NOT NULL DEFAULT 0")
	if err := database.Ready(ctx, db); err == nil || !strings.Contains(err.Error(), "home_game_views.views") {
		t.Fatal("readiness must still reject schema drift:", err)
	}
}

func TestHomeViewsCountOnlyMarkedPublishedReads(t *testing.T) {
	f := orderDB(t)
	ctx := t.Context()
	mux := http.NewServeMux()
	f.auth.service.Register(mux)
	f.catalog.Register(mux)
	get := func(path string, status int) {
		t.Helper()
		r := httptest.NewRequestWithContext(ctx, http.MethodGet, path, nil)
		r.Header.Set("User-Agent", "home-view-test-agent")
		r.Header.Set("Referer", "https://referrer.example.test/")
		w := httptest.NewRecorder()
		mux.ServeHTTP(w, r)
		if w.Code != status {
			t.Fatal(path, w.Code, w.Body.String())
		}
	}
	views := func(slug string) int64 {
		t.Helper()
		var total int64
		if err := f.auth.db.QueryRowContext(ctx, "SELECT COALESCE(SUM(views),0) FROM home_game_views WHERE slug=?", slug).Scan(&total); err != nil {
			t.Fatal(err)
		}
		return total
	}
	base := "/api/v1/catalog/games/" + f.game.Slug
	get(base+"?from=home", http.StatusOK)
	get(base+"?from=home", http.StatusOK) // a revalidation counts again
	get(base, http.StatusOK)              // hubs and the configurator are not counted
	get(base+"?from=hub", http.StatusOK)
	get("/api/v1/catalog/games/no-such-game?from=home", http.StatusNotFound)
	if got := views(f.game.Slug); got != 2 {
		t.Fatal("marked reads", got)
	}
	if got := views("no-such-game"); got != 0 {
		t.Fatal("an unknown slug was counted", got)
	}
	today := time.Now().UTC().Format(time.DateOnly)
	report, err := catalog.HomeViews(ctx, f.auth.client)
	if err != nil || len(report) != 1 || report[0].Slug != f.game.Slug || report[0].Views != 2 || (report[0].Day != today && report[0].Day != time.Now().UTC().Add(-time.Minute).Format(time.DateOnly)) {
		t.Fatal("staff report", report, err)
	}

	// A spent ceiling writes nothing (the gate itself is unit-tested).
	if err = f.catalog.CountHomeView(ctx, f.game.Slug, 0); err != nil || views(f.game.Slug) != 2 {
		t.Fatal("a spent ceiling counted", views(f.game.Slug), err)
	}

	// Only the day, slug and count are stored; no request detail reaches the table.
	rows, err := f.auth.db.QueryContext(ctx, "SELECT column_name FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='home_game_views' ORDER BY column_name")
	if err != nil {
		t.Fatal(err)
	}
	defer func() {
		if closeErr := rows.Close(); closeErr != nil {
			t.Error(closeErr)
		}
	}()
	var columns []string
	for rows.Next() {
		var column string
		if err = rows.Scan(&column); err != nil {
			t.Fatal(err)
		}
		columns = append(columns, column)
	}
	if rows.Err() != nil || strings.Join(columns, ",") != "day,slug,views" {
		t.Fatal("stored columns", columns, rows.Err())
	}
}
