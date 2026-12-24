package availability

import (
	"context"
	"encoding/json"

	"entgo.io/ent/dialect/sql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/catalogrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/game"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
)

type offering struct {
	marker    string
	listingID string
	gameID    string
	label     string
	available bool
	limited   bool
	exists    bool
	// fits selects the current releases of the accounts on sale that match.
	fits *sql.Selector
}

// offering reads released content only. Paused/archived/missing offerings are closed.
func readOffering(ctx context.Context, c *ent.Client, slug, packKey, variantKey string) (offering, error) {
	g, e := c.Game.Query().Where(game.SlugEQ(slug)).Only(ctx)
	if ent.IsNotFound(e) {
		return offering{}, nil
	}
	if e != nil {
		return offering{}, e
	}
	result := offering{gameID: g.ID, label: slug + " / " + packKey + " / " + variantKey}
	if !g.Published || g.CurrentRelease == "" {
		return result, nil
	}
	release, e := c.CatalogRelease.Query().Where(catalogrelease.IDEQ(g.CurrentRelease), catalogrelease.GameIDEQ(g.ID)).Only(ctx)
	if e != nil {
		return result, e
	}
	raw, e := json.Marshal(release.Configuration)
	if e != nil {
		return result, e
	}
	var config catalog.Configuration
	if e = json.Unmarshal(raw, &config); e != nil {
		return result, e
	}
	for _, pack := range config.Packages {
		if pack.Key != packKey {
			continue
		}
		for _, variant := range pack.Variants {
			if variant.Key != variantKey {
				continue
			}
			result.label = config.Name + " / " + pack.Name + " / " + variant.Name
			result.exists = !g.Archived
			result.limited = variant.Capacity != nil
			if !catalog.Available(config, g.Paused, "boost") || g.Archived {
				return result, nil
			}
			result.available = true
			if variant.Capacity != nil {
				n, countErr := c.OrderContract.Query().Where(ordercontract.GameIDEQ(g.ID), ordercontract.PackageKeyEQ(packKey), ordercontract.VariantKeyEQ(variantKey), ordercontract.CapacityHeldEQ(true)).Count(ctx)
				if countErr != nil {
					return result, countErr
				}
				result.available = n < *variant.Capacity
			}
			return result, nil
		}
	}
	return result, nil
}

// linkLabel names a published package for its own unsubscribe link. Anything
// without a published name (a removed package, an account alert) stays unnamed.
func linkLabel(ctx context.Context, c *ent.Client, targetID string) (label string, accounts bool, e error) {
	target, e := c.AvailabilityTarget.Get(ctx, targetID)
	if e != nil {
		return "", false, e
	}
	if target.Criteria != nil {
		return "", true, nil
	}
	offer, e := readTarget(ctx, c, target)
	if e != nil || !offer.exists {
		return "", false, e
	}
	return offer.label, false, nil
}
func (s *Store) view(ctx context.Context, c *ent.Client, row *ent.AvailabilitySubscription) (View, error) {
	target, e := c.AvailabilityTarget.Get(ctx, row.TargetID)
	if e != nil {
		return View{}, e
	}
	offer, e := readTarget(ctx, c, target)
	if e != nil {
		return View{}, e
	}
	state := row.State
	if state == "active" {
		account, readErr := c.User.Get(ctx, row.UserID)
		if readErr != nil {
			return View{}, readErr
		}
		if !s.eligible(account, row) {
			state = "suppressed"
		}
	}
	v := View{ID: row.ID, Version: row.Version, State: state, Slug: target.Slug, Package: target.PackageKey, Variant: target.VariantKey, Label: offer.label, Available: offer.available, UpdatedAt: row.UpdatedAt}
	if target.Criteria != nil {
		raw, encodeErr := json.Marshal(target.Criteria)
		if encodeErr != nil {
			return View{}, encodeErr
		}
		var criteria AccountCriteria
		if decodeErr := json.Unmarshal(raw, &criteria); decodeErr != nil {
			return View{}, decodeErr
		}
		v.Account = &criteria
	}
	return v, nil
}
