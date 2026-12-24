package resale

import (
	"context"
	"slices"
	"strings"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
)

// MarketFilters holds the regions and ranks of accounts on sale now.
type MarketFilters struct {
	Regions []string `json:"regions"`
	Ranks   []string `json:"ranks"`
}

// MarketFilters reads published text only, for one game or, without a slug, all
// of them. A game whose account sales are off adds nothing, as in the list.
func (s *Store) MarketFilters(ctx context.Context, slug string) (MarketFilters, error) {
	result := MarketFilters{Regions: []string{}, Ranks: []string{}}
	if !text(slug, 0, 80) {
		return result, ErrInvalid
	}
	query := s.client.AccountListing.Query().Where(accountlisting.StateEQ("published"))
	if slug != "" {
		query.Where(accountlisting.SlugEQ(slug))
	}
	var rows []struct {
		GameID string `json:"game_id"`
		Region string `json:"public_region"`
		Rank   string `json:"public_rank"`
	}
	// shortcut: the first 1000 distinct pairs, raise it when more are on sale at once.
	if err := query.Unique(true).Limit(1000).Select(accountlisting.FieldGameID, accountlisting.FieldPublicRegion, accountlisting.FieldPublicRank).Scan(ctx, &rows); err != nil {
		return result, err
	}
	available := map[string]bool{}
	for _, row := range rows {
		open, known := available[row.GameID]
		if !known {
			var err error
			if open, err = accountsAvailable(ctx, s.client, row.GameID); err != nil {
				return result, err
			}
			available[row.GameID] = open
		}
		if open {
			result.Regions = append(result.Regions, row.Region)
			result.Ranks = append(result.Ranks, row.Rank)
		}
	}
	result.Regions, result.Ranks = choices(result.Regions), choices(result.Ranks)
	return result, nil
}

// choices sorts and keeps one spelling of each value; the filter ignores case.
func choices(values []string) []string {
	kept := []string{}
	for _, value := range values {
		if value = strings.TrimSpace(value); value != "" {
			kept = append(kept, value)
		}
	}
	slices.SortFunc(kept, func(a, b string) int {
		if order := strings.Compare(strings.ToLower(a), strings.ToLower(b)); order != 0 {
			return order
		}
		return strings.Compare(a, b)
	})
	return slices.CompactFunc(kept, strings.EqualFold)
}
