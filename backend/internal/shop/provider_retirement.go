package shop

import (
	"context"
	"errors"
	"slices"
	"strconv"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/game"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproduct"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// RetirementListing names one listing in a provider retirement report.
type RetirementListing struct {
	ID    string `json:"id"`
	Title string `json:"title"`
	State string `json:"state"`
}

// RetirementReport counts what a provider retirement found and changed.
type RetirementReport struct {
	Executed bool `json:"executed"`
	// Retire lists published or paused listings selling only this provider.
	Retire []RetirementListing `json:"retire"`
	// Retired were archived by this run; Deferred have an open checkout and
	// are left for a later run.
	Retired  []RetirementListing `json:"retired"`
	Deferred []RetirementListing `json:"deferred"`
	// Mixed listings also sell another provider. They stay published;
	// automation keeps only the other provider's offer.
	Mixed []RetirementListing `json:"mixed"`
	// MixedFixedPrice are mixed listings with a fixed price; automation
	// replaces it with this provider's cost plus the default markup.
	MixedFixedPrice []RetirementListing `json:"mixed_fixed_price"`
	// Templates are automation artwork/terms templates. They are never
	// retired: automation could create nothing without them. Staff choose
	// new templates first.
	Templates []RetirementListing `json:"templates"`
}

type retirementCandidate struct {
	row     *ent.ShopProduct
	sources []suppliers.SourceRef
	fixed   bool
}

// RetireProviderListings archives a game's published and paused listings
// whose current release sells only connection, exactly as a staff archive
// does, so they leave the shop while orders, quotes, releases and evidence
// stay intact. It is an audited operator action (owner, 30 October 2026:
// Nexus products are removed and only published manually). Without execute
// it only reports. With ids, only those listings are considered, so a later
// run (for example after a deferred checkout) never touches listings staff
// published after the reviewed report.
func (s *Store) RetireProviderListings(ctx context.Context, connection suppliers.Connection, gameSlug, operator string, execute bool, ids []string) (out RetirementReport, err error) {
	if connection != suppliers.NexusProduction || gameSlug == "" || len(operator) < 3 || len(operator) > 200 || len(ids) > 5000 || slices.ContainsFunc(ids, func(id string) bool { return !validID(id) }) {
		return out, ErrInvalid
	}
	out = RetirementReport{Executed: execute, Retire: []RetirementListing{}, Retired: []RetirementListing{}, Deferred: []RetirementListing{}, Mixed: []RetirementListing{}, MixedFixedPrice: []RetirementListing{}, Templates: []RetirementListing{}}
	var candidates []retirementCandidate
	templates := map[string]bool{}
	err = s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		g, e := tx.Game.Query().Where(game.SlugEQ(gameSlug)).Only(ctx)
		if e != nil {
			return e
		}
		rule, e := tx.ShopAutomationRule.Get(ctx, g.ID)
		if e != nil && !ent.IsNotFound(e) {
			return e
		}
		for _, id := range templateIDs(rule) {
			templates[id] = true
		}
		candidates, e = providerListings(ctx, tx, g.ID)
		return e
	})
	if err != nil {
		return out, err
	}
	for _, item := range candidates {
		if len(ids) > 0 && !slices.Contains(ids, item.row.ID) {
			continue
		}
		listing := RetirementListing{ID: item.row.ID, Title: item.row.Title, State: item.row.State}
		providers := map[suppliers.Connection]bool{}
		for _, source := range item.sources {
			providers[source.Connection] = true
		}
		switch {
		case !providers[connection]:
			continue
		case len(providers) > 1:
			out.Mixed = append(out.Mixed, listing)
			if item.fixed {
				out.MixedFixedPrice = append(out.MixedFixedPrice, listing)
			}
			continue
		}
		if templates[item.row.ID] {
			out.Templates = append(out.Templates, listing)
			continue
		}
		out.Retire = append(out.Retire, listing)
		if !execute {
			continue
		}
		e := s.retireListing(ctx, item.row, connection, operator)
		switch {
		case errors.Is(e, errSkipped):
			out.Deferred = append(out.Deferred, listing)
		case e != nil:
			return out, e
		default:
			out.Retired = append(out.Retired, listing)
		}
	}
	return out, nil
}

func providerListings(ctx context.Context, tx *ent.Tx, gameID string) ([]retirementCandidate, error) {
	rows, err := tx.ShopProduct.Query().Where(shopproduct.GameIDEQ(gameID), shopproduct.StateIn("published", "paused"), shopproduct.CurrentReleaseNEQ("")).Order(ent.Asc(shopproduct.FieldID)).Limit(5001).All(ctx)
	if err != nil {
		return nil, err
	}
	if len(rows) > 5000 {
		return nil, ErrConflict
	}
	out := make([]retirementCandidate, 0, len(rows))
	for _, row := range rows {
		item := retirementCandidate{row: row}
		shared, e := tx.SupplierRoutingBinding.Query().Where(supplierroutingbinding.ReleaseIDEQ(row.CurrentRelease), supplierroutingbinding.ShopProductIDEQ(row.ID)).Only(ctx)
		if e != nil && !ent.IsNotFound(e) {
			return nil, e
		}
		if shared != nil && shared.Data != nil {
			item.sources, item.fixed = suppliers.RoutingSources(*shared.Data), shared.Data.OverrideMinor != ""
		}
		legacy, e := tx.SupplierBinding.Query().Where(supplierbinding.ReleaseIDEQ(row.CurrentRelease), supplierbinding.ShopProductIDEQ(row.ID)).Only(ctx)
		if e != nil && !ent.IsNotFound(e) {
			return nil, e
		}
		if legacy != nil && legacy.Data != nil {
			item.sources, item.fixed = append(item.sources, suppliers.ListingSources(*legacy.Data)...), item.fixed || legacy.Data.OverrideMinor != ""
		}
		if len(item.sources) > 0 {
			out = append(out, item)
		}
	}
	return out, nil
}

// retireListing archives one listing under its observed version. An open
// checkout defers it (errSkipped) so no customer payment is interrupted.
func (s *Store) retireListing(ctx context.Context, seen *ent.ShopProduct, connection suppliers.Connection, operator string) error {
	return s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		row, err := tx.ShopProduct.Get(ctx, seen.ID)
		if err != nil {
			return err
		}
		if row.Version != seen.Version || row.CurrentRelease != seen.CurrentRelease || !slices.Contains([]string{"published", "paused"}, row.State) {
			return errSkipped
		}
		if err = s.automationQuoteFence(ctx, tx, row); err != nil {
			return err
		}
		now := s.now()
		archived, err := tx.ShopProduct.UpdateOne(row).Where(shopproduct.VersionEQ(row.Version), shopproduct.StateEQ(row.State)).AddVersion(1).SetState("archived").SetUpdatedAt(now).Save(ctx)
		if ent.IsNotFound(err) {
			return errSkipped
		}
		if err != nil {
			return err
		}
		note := "Removed from the shop: products from this provider are now published by staff only."
		if _, err = tx.ShopProductEvent.Create().SetProductID(row.ID).SetVersion(archived.Version).SetAction("archive").SetActorID("").SetNote(note).SetCreatedAt(now).Save(ctx); err != nil {
			return err
		}
		_, err = tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID("").SetActorReference("operator:" + operator).SetAction("shop_product_provider_retired").SetTargetID(row.ID).SetMetadata(map[string]string{"connection": string(connection), "previous_state": row.State, "previous_release": row.CurrentRelease, "version": strconv.Itoa(archived.Version)}).SetCreatedAt(now).Save(ctx)
		return err
	})
}
