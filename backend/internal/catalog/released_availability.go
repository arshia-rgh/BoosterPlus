package catalog

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/catalogrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/game"
)

// GameAvailable reads only the released policy, using the caller's client so
// reservations can check availability inside their existing transaction fence.
// Draft edits cannot change current sale eligibility.
func GameAvailable(ctx context.Context, client *ent.Client, g *ent.Game, service string) (bool, error) {
	if !g.Published || g.Archived || g.Paused || g.CurrentRelease == "" {
		return false, nil
	}
	r, err := client.CatalogRelease.Query().Where(catalogrelease.IDEQ(g.CurrentRelease), catalogrelease.GameIDEQ(g.ID)).Only(ctx)
	if err != nil {
		return false, err
	}
	c, err := configuration(r.Configuration)
	if err != nil {
		return false, err
	}
	return Available(c, false, service), nil
}

// ClosedGames returns the given games that do not offer the service right now.
func ClosedGames(ctx context.Context, client *ent.Client, ids []string, service string) (map[string]bool, error) {
	closed := map[string]bool{}
	if len(ids) == 0 {
		return closed, nil
	}
	rows, err := client.Game.Query().Where(game.IDIn(ids...)).All(ctx)
	if err != nil {
		return nil, err
	}
	for _, row := range rows {
		open, err := GameAvailable(ctx, client, row, service)
		if err != nil {
			return nil, err
		}
		if !open {
			closed[row.ID] = true
		}
	}
	return closed, nil
}

// AccountSalesOpen reports whether the released policy currently accepts new
// seller submissions: an available accounts service with a configured intake.
func AccountSalesOpen(ctx context.Context, client *ent.Client, g *ent.Game) (bool, error) {
	if !g.Published || g.Archived || g.Paused || g.CurrentRelease == "" {
		return false, nil
	}
	r, err := client.CatalogRelease.Query().Where(catalogrelease.IDEQ(g.CurrentRelease), catalogrelease.GameIDEQ(g.ID)).Only(ctx)
	if err != nil {
		return false, err
	}
	c, err := configuration(r.Configuration)
	if err != nil {
		return false, err
	}
	return c.Intake != nil && Available(c, false, "accounts"), nil
}
