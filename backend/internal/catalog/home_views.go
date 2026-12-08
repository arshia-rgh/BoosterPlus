package catalog

import (
	"context"
	"errors"
	"sync"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
)

// HomeViewCeiling caps counted homepage stage views per game slug per minute,
// across every visitor. The API sees the storefront server as one client, so
// the limit is keyed on the slug alone, never on an address (card #466).
const HomeViewCeiling = 600

// homeViewGate spends the per-slug ceiling in memory, so a flood past it
// writes nothing to the database.
// shortcut: the ceiling is per API process and production runs one; move it to shared storage if the API scales out.
type homeViewGate struct {
	mu     sync.Mutex
	minute int64
	used   map[string]int
}

func (g *homeViewGate) allow(slug string, ceiling int, now time.Time) bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	if minute := now.Unix() / 60; minute != g.minute || g.used == nil {
		g.minute, g.used = minute, map[string]int{}
	}
	if g.used[slug] >= ceiling {
		return false
	}
	g.used[slug]++
	return true
}

// CountHomeView adds one homepage stage view for a published game's slug on
// today's UTC date, unless the slug's per-minute ceiling is spent. It reads
// and stores no visitor data. The count is a rough signal anyone can inflate
// or, by spending the ceiling, hold down: never use it for money, ranking or
// anything visitors see.
func (s *Store) CountHomeView(ctx context.Context, slug string, ceiling int) error {
	now := time.Now()
	if !s.views.allow(slug, ceiling, now) {
		return nil
	}
	_, err := s.client.ExecContext(ctx, "INSERT INTO home_game_views (day, slug, views) VALUES (?,?,1) ON DUPLICATE KEY UPDATE views=views+1", now.UTC().Format(time.DateOnly), slug)
	return err
}

// HomeView is one game's homepage stage views on one UTC day.
type HomeView struct {
	Day   string `json:"day"`
	Slug  string `json:"slug"`
	Views int64  `json:"views"`
}

// HomeViews lists every stored count, oldest day first, for the staff CLI.
func HomeViews(ctx context.Context, client *ent.Client) (result []HomeView, err error) {
	rows, err := client.QueryContext(ctx, "SELECT DATE_FORMAT(day, '%Y-%m-%d'), slug, views FROM home_game_views ORDER BY day, slug")
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	result = []HomeView{}
	for rows.Next() {
		var view HomeView
		if err = rows.Scan(&view.Day, &view.Slug, &view.Views); err != nil {
			return nil, err
		}
		result = append(result, view)
	}
	return result, rows.Err()
}
