package shop

import (
	"context"
	"errors"
	"slices"
	"strings"
	"time"

	"entgo.io/ent/dialect/sql"
	"entgo.io/ent/dialect/sql/sqljson"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplieritem"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// A continuation stays below the six-minute rule lease even when each of its
// independent supplier reads reaches the bounded timeout.
const automationProductBatch = 3

type automationSource struct {
	connection *ent.SupplierConnection
	item       *ent.SupplierItem
	mapping    suppliers.AutomaticMapping
	offerID    string
}

type automationGroup struct {
	digest  string
	mapping suppliers.AutomaticMapping
	sources []automationSource
	// managed marks a Nexus offer that staff published manually at the default
	// markup. Automation keeps that listing current but never creates, merges
	// or publishes Nexus products (owner, 30 October 2026).
	managed bool
}

// RunShopAutomation automatically publishes and updates FazerCards products
// only (owner, 30 October 2026). It performs catalog reads and publication
// only: it never creates orders, chooses a paid route, retries purchases or
// changes contracts.
func (s *Store) RunShopAutomation(ctx context.Context, ruleID string, version int, lease, after string) (string, map[string]int, error) {
	return s.runCatalogPass(ctx, ruleID, version, lease, after, false)
}

// RunNexusMaintenance keeps staff-published Nexus listings current (price
// inputs and safe field changes). It never creates or publishes a listing.
func (s *Store) RunNexusMaintenance(ctx context.Context, ruleID string, version int, lease, after string) (string, map[string]int, error) {
	return s.runCatalogPass(ctx, ruleID, version, lease, after, true)
}

func (s *Store) runCatalogPass(ctx context.Context, ruleID string, version int, lease, after string, nexus bool) (next string, counts map[string]int, err error) {
	counts = map[string]int{}
	if s.supplier == nil || !validID(ruleID) || !validVersion(version) || !validID(lease) || len(after) > 64 {
		return "", counts, ErrInvalid
	}
	var groups []automationGroup
	err = s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		rule, _, e := s.automationProcessFence(ctx, tx, ruleID, version, lease)
		if e != nil {
			return e
		}
		var exceptions int
		groups, exceptions, e = s.automationGroups(ctx, tx, rule, nexus)
		if after == "" {
			counts["exceptions"] += exceptions
		}
		return e
	})
	if err != nil {
		return "", counts, err
	}
	remaining := groups[:0]
	for _, group := range groups {
		if group.digest > after {
			remaining = append(remaining, group)
		}
	}
	more := len(remaining) > automationProductBatch
	if more {
		remaining = remaining[:automationProductBatch]
	}
	for _, group := range remaining {
		status, e := s.automationProcessGroup(ctx, ruleID, version, lease, group)
		if errors.Is(e, errSkipped) || errors.Is(e, ErrConflict) || ent.IsConstraintError(e) {
			counts["deferred"]++
			continue
		}
		if errors.Is(e, ErrInvalid) || errors.Is(e, suppliers.ErrEvidence) || errors.Is(e, suppliers.ErrNoEligibleOffer) || publicationProblem(e) {
			counts["exceptions"]++
			continue
		}
		if e != nil {
			return "", counts, e
		}
		counts[status]++
	}
	if more {
		next = remaining[len(remaining)-1].digest
	}
	return next, counts, nil
}

func (s *Store) automationProcessFence(ctx context.Context, tx *ent.Tx, id string, version int, lease string) (*ent.ShopAutomationRule, *ent.Game, error) {
	rule, err := tx.ShopAutomationRule.Get(ctx, id)
	if err != nil {
		return nil, nil, err
	}
	if !rule.Enabled || rule.Version != version || rule.LeaseOwner != lease || rule.LeaseUntil == nil || !rule.LeaseUntil.After(s.now()) {
		return nil, nil, errSkipped
	}
	actor, err := tx.User.Get(ctx, rule.UpdatedBy)
	if err != nil {
		return nil, nil, err
	}
	if actor.Portal != string(identity.PortalAdmin) || actor.DeletedAt != nil || actor.Suspended || !actor.MfaEnabled || actor.EmailVerifiedAt == nil || actor.Role != identity.RoleAdmin && actor.Role != identity.RoleOwner {
		return nil, nil, errSkipped
	}
	game, err := tx.Game.Get(ctx, id)
	if err != nil {
		return nil, nil, err
	}
	if game.Slug != "mobile-legends" || !game.Published || game.Archived || game.Paused {
		return nil, nil, errSkipped
	}
	available, err := catalog.GameAvailable(ctx, tx.Client(), game, "shop")
	if err != nil {
		return nil, nil, err
	}
	if !available {
		return nil, nil, errSkipped
	}
	return rule, game, nil
}

func (s *Store) automationGroups(ctx context.Context, tx *ent.Tx, rule *ent.ShopAutomationRule, nexus bool) ([]automationGroup, int, error) {
	byID := map[string]*automationGroup{}
	exceptions := 0
	connectionID, managed := suppliers.FazerProduction, map[suppliers.SourceRef]bool{}
	if nexus {
		connectionID = suppliers.NexusProduction
		var err error
		if managed, err = manualNexusOffers(ctx, tx, rule); err != nil || len(managed) == 0 {
			return nil, 0, err
		}
	}
	// One provider per pass; `continue` skips an unavailable or stale import.
	for range 1 {
		conn, err := tx.SupplierConnection.Get(ctx, string(connectionID))
		if ent.IsNotFound(err) || err == nil && (conn.CurrentImport == "" || !s.supplier.MerchantConfigured(connectionID, conn.MerchantID)) {
			continue
		}
		if err != nil {
			return nil, 0, err
		}
		run, err := tx.SupplierImport.Get(ctx, conn.CurrentImport)
		if err != nil {
			return nil, 0, err
		}
		if run.State != "complete" || run.ConnectionID != conn.ID || run.MerchantID != conn.MerchantID {
			return nil, 0, ErrConflict
		}
		if !run.UpdatedAt.After(s.now().Add(-time.Hour)) {
			continue // One stale optional source does not stop a fresh source.
		}
		// Bound this game's candidates, not the provider's complete multi-game
		// import. Fazer stores hashed game IDs, so its native category namespace
		// is the scoped candidate filter; exact equivalence is still checked below.
		query := tx.SupplierItem.Query().Where(supplieritem.ImportIDEQ(run.ID), supplieritem.ConnectionIDEQ(conn.ID))
		if connectionID == suppliers.NexusProduction {
			query.Where(supplieritem.GameIDEQ("mlbb"))
		} else {
			query.Where(func(selector *sql.Selector) {
				selector.Where(sqljson.StringHasPrefix(selector.C(supplieritem.FieldData), "mobile_legends_", sqljson.Path("source", "category_id")))
			})
		}
		items, err := query.Order(ent.Asc(supplieritem.FieldID)).Limit(10001).All(ctx)
		if err != nil {
			return nil, 0, err
		}
		if len(items) > 10000 {
			return nil, 0, ErrInvalid
		}
		for _, item := range items {
			if item.Data == nil || item.ConnectionID != conn.ID || item.Data.ID != item.ProductID || !automationMLBBItem(*item.Data) {
				continue
			}
			for _, offer := range item.Data.Offers {
				if connectionID == suppliers.NexusProduction && !managed[suppliers.SourceRef{Connection: connectionID, MerchantID: conn.MerchantID, ProductID: item.ProductID, OfferID: offer.ID}] {
					continue
				}
				mapped, e := suppliers.AutomaticMLBBMapping(connectionID, rule.ID, *item.Data, offer.ID)
				if e != nil {
					exceptions++
					continue
				}
				// One public product per provider, game/edition, guaranteed benefit,
				// region and delivery method. Restrictions stay on each source.
				digest, e := suppliers.ProviderIdentityKey(mapped.Identity, []suppliers.SourceRef{{Connection: connectionID}})
				if e != nil {
					return nil, 0, e
				}
				if byID[digest] == nil {
					byID[digest] = &automationGroup{digest: digest}
				}
				byID[digest].sources = append(byID[digest].sources, automationSource{connection: conn, item: item, mapping: mapped, offerID: offer.ID})
			}
		}
	}
	groups := make([]automationGroup, 0, len(byID))
	for _, value := range byID {
		value.managed = value.sources[0].connection.ID == string(suppliers.NexusProduction)
		// Two offers of one supplier account are two different products even
		// when the recipe maps them alike; the equivalence is ambiguous and
		// stays a staff exception (nothing is merged, created or updated).
		if len(value.sources) != 1 || automationSameSupplier(value.sources) {
			exceptions++
			continue
		}
		groups = append(groups, automationPublicGroup(*value))
	}
	slices.SortFunc(groups, func(a, b automationGroup) int { return strings.Compare(a.digest, b.digest) })
	return groups, exceptions, nil
}

// automationPublicGroup orders sources deterministically and derives the
// public identity: the shared benefit with only the restrictions every source
// has. Each source keeps its own exact mapping identity for routing eligibility.
func automationPublicGroup(group automationGroup) automationGroup {
	slices.SortFunc(group.sources, func(a, b automationSource) int {
		return strings.Compare(a.connection.ID+"\x00"+a.item.ProductID+"\x00"+a.offerID, b.connection.ID+"\x00"+b.item.ProductID+"\x00"+b.offerID)
	})
	identities := make([]suppliers.ProductIdentity, 0, len(group.sources))
	for _, source := range group.sources {
		identities = append(identities, source.mapping.Identity)
	}
	group.mapping = group.sources[0].mapping
	group.mapping.Identity.Region = suppliers.NormalizeRegion(group.mapping.Identity.Region)
	group.mapping.Identity.Conditions = suppliers.CommonConditions(identities)
	return group
}

func automationSameSupplier(sources []automationSource) bool {
	seen := map[[2]string]bool{}
	for _, source := range sources {
		key := [2]string{source.connection.ID, source.connection.MerchantID}
		if seen[key] {
			return true
		}
		seen[key] = true
	}
	return false
}

func automationMLBBItem(value suppliers.Product) bool {
	return value.GameID == "mlbb" || value.Source != nil && strings.HasPrefix(value.Source.CategoryID, "mobile_legends_")
}

func (s *Store) automationProcessGroup(ctx context.Context, ruleID string, version int, lease string, group automationGroup) (string, error) {
	seen, err := s.automationRead(ctx, ruleID, version, lease, group)
	if err != nil {
		return "", err
	}
	if seen.unchanged {
		if seen.registry == nil {
			// Existing single listings acquire their identity claim without a
			// new release, so later duplicates are refused at publication.
			return "unchanged", s.automationClaim(ctx, ruleID, version, lease, group, seen)
		}
		return "unchanged", nil
	}
	quantity, err := RoutingQuantity(seen.prepared.definition)
	if err != nil {
		return "", err
	}
	readCtx, cancel := context.WithTimeout(suppliers.WithSharedObservation(ctx), 80*time.Second)
	observations, err := s.supplier.ObserveEligibleOffers(readCtx, seen.prepared.definition, quantity.Min, seen.allowed)
	cancel()
	if err != nil {
		if ctx.Err() != nil {
			return "", ctx.Err()
		}
		return "deferred", nil // Read failure never changes an existing publication.
	}
	retail, err := RoutingRetailPreview(seen.prepared.definition, observations, quantity.Min, s.now())
	if err != nil {
		return "", err
	}
	return s.automationApply(ctx, ruleID, version, lease, group, seen, observations, retail)
}

func (s *Store) automationClaim(ctx context.Context, ruleID string, version int, lease string, group automationGroup, seen automationRead) error {
	return s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		rule, _, e := s.automationProcessFence(ctx, tx, ruleID, version, lease)
		if e != nil {
			return e
		}
		row, retired, registry, e := automationExisting(ctx, tx, rule, group)
		if e != nil {
			return e
		}
		if row == nil || len(retired) != 0 || registry != nil || row.ID != seen.row.ID || row.Version != seen.row.Version || row.State != "published" || row.CurrentRelease != seen.row.CurrentRelease {
			return errSkipped
		}
		return claimPublicIdentity(ctx, tx, group.digest, rule.ID, row.ID, s.now())
	})
}
