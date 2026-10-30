package shop

import (
	"context"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/discount"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproduct"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproductalias"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shoppublicidentity"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierofferlink"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierprice"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// duplicateListingIssue is returned when publishing would expose a second
// listing for a product that another active listing already sells.
var duplicateListingIssue = Issue{"supplier", "Another listing already sells this product (same game, benefit, region and delivery method). Link this offer to that listing instead."}

// identityOwner is an active listing and the exact offers its current release sells.
type identityOwner struct {
	ID      string
	Sources []suppliers.SourceRef
}

// publicIdentityForRelease derives the public identity of a supplier-backed
// listing, scoped to its provider. Shared listings carry a reviewed identity; legacy single-offer
// listings are classified with the reviewed automatic recipe only. Manual
// PLAYORA products and unclassified offers have no claim. The exact offers are
// returned too: a supplier never sells one product twice (see
// suppliers.DistinctSupplierProducts).
func publicIdentityForRelease(shared *suppliers.RoutingDefinition, legacy *suppliers.ListingBinding, gameID string) (string, []suppliers.SourceRef, bool) {
	if shared != nil {
		sources := suppliers.RoutingSources(*shared)
		key, err := suppliers.ProviderIdentityKey(shared.Identity, sources)
		return key, sources, err == nil
	}
	if legacy == nil {
		return "", nil, false
	}
	mapping, err := suppliers.AutomaticMLBBMapping(legacy.Connection, gameID, legacy.Product, legacy.OfferID)
	if err != nil {
		return "", nil, false
	}
	sources := suppliers.ListingSources(*legacy)
	key, err := suppliers.ProviderIdentityKey(mapping.Identity, sources)
	return key, sources, err == nil
}

// claimPublicIdentity records that productID is the only active listing for
// key. A claim held by a listing staff archived (not merged) is transferred;
// a claim held by any other active listing is a duplicate and is refused.
// Concurrent claims serialize on the primary key and the unique listing key.
func claimPublicIdentity(ctx context.Context, tx *ent.Tx, key, gameID, productID string, now time.Time) error {
	claim, err := tx.ShopPublicIdentity.Get(ctx, key)
	if err != nil && !ent.IsNotFound(err) {
		return err
	}
	if claim != nil && claim.ShopProductID == productID {
		// Still write the row, so a concurrent transfer of this claim to an
		// equivalent listing conflicts with this publication.
		return fenceClaim(ctx, tx, claim, productID, now)
	}
	// One listing claims one identity. A listing whose reviewed identity was
	// deliberately changed releases its previous claim.
	if _, err = tx.ShopPublicIdentity.Delete().Where(shoppublicidentity.ShopProductIDEQ(productID), shoppublicidentity.IDNEQ(key)).Exec(ctx); err != nil {
		return err
	}
	if claim == nil {
		_, err = tx.ShopPublicIdentity.Create().SetID(key).SetGameID(gameID).SetShopProductID(productID).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
		if ent.IsConstraintError(err) {
			return ErrConflict
		}
		return err
	}
	owner, err := tx.ShopProduct.Get(ctx, claim.ShopProductID)
	if err != nil && !ent.IsNotFound(err) {
		return err
	}
	if owner != nil && owner.State != "archived" {
		return &Invalid{[]Issue{duplicateListingIssue}}
	}
	if owner != nil {
		if merged, e := tx.ShopProductAlias.Query().Where(shopproductalias.IDEQ(owner.ID)).Exist(ctx); e != nil || merged {
			if e != nil {
				return e
			}
			return &Invalid{[]Issue{duplicateListingIssue}}
		}
	}
	return fenceClaim(ctx, tx, claim, productID, now)
}

// fenceClaim conditionally rewrites the claim row as observed. Under TiDB
// pessimistic transactions an UPDATE re-reads the latest committed row, so a
// concurrent publication that already changed it matches nothing and this
// one fails with ErrConflict instead of both committing. updated_at always
// moves forward, even under a fixed clock, so every touch is observable.
func fenceClaim(ctx context.Context, tx *ent.Tx, claim *ent.ShopPublicIdentity, holder string, now time.Time) error {
	// Compare at the column's microsecond precision so the stored value
	// really changes.
	next := now.Truncate(time.Microsecond)
	if !next.After(claim.UpdatedAt) {
		next = claim.UpdatedAt.Add(time.Microsecond)
	}
	n, err := tx.ShopPublicIdentity.Update().Where(shoppublicidentity.IDEQ(claim.ID), shoppublicidentity.ShopProductIDEQ(claim.ShopProductID), shoppublicidentity.UpdatedAtEQ(claim.UpdatedAt)).SetShopProductID(holder).SetUpdatedAt(next).Save(ctx)
	if ent.IsConstraintError(err) {
		return ErrConflict
	}
	if err != nil {
		return err
	}
	if n != 1 {
		return ErrConflict
	}
	return nil
}

// touchSharedClaim serializes publication of an identity that different
// products of one supplier share. No listing holds it exclusively, but every
// such publication writes the claim row, so two concurrent publications of the
// same product conflict instead of both passing the active-listing check. The
// listing's claim on any other identity is released.
func touchSharedClaim(ctx context.Context, tx *ent.Tx, key, gameID, productID string, now time.Time) error {
	if _, err := tx.ShopPublicIdentity.Delete().Where(shoppublicidentity.ShopProductIDEQ(productID), shoppublicidentity.IDNEQ(key)).Exec(ctx); err != nil {
		return err
	}
	claim, err := tx.ShopPublicIdentity.Get(ctx, key)
	if ent.IsNotFound(err) {
		_, err = tx.ShopPublicIdentity.Create().SetID(key).SetGameID(gameID).SetShopProductID(productID).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
		if ent.IsConstraintError(err) {
			return ErrConflict
		}
		return err
	}
	if err != nil {
		return err
	}
	return fenceClaim(ctx, tx, claim, claim.ShopProductID, now)
}

// publicationClaim enforces one active listing per public identity for every
// staff publication or resumption of a supplier-backed release.
func publicationClaim(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, releaseID string, now time.Time) error {
	shared, err := tx.SupplierRoutingBinding.Get(ctx, releaseID)
	if err != nil && !ent.IsNotFound(err) {
		return err
	}
	legacy, err := tx.SupplierBinding.Get(ctx, releaseID)
	if err != nil && !ent.IsNotFound(err) {
		return err
	}
	var sharedData *suppliers.RoutingDefinition
	var legacyData *suppliers.ListingBinding
	if shared != nil {
		sharedData = shared.Data
	}
	if legacy != nil {
		legacyData = legacy.Data
	}
	return claimIdentity(ctx, tx, row, sharedData, legacyData, now)
}

// claimIdentity claims the listing's public identity, refusing a merged
// listing and any other active listing of the same product, including one
// published before identity claims existed. Another listing that sells a
// different offer of the same supplier is a different product: it is allowed,
// and neither listing then holds the identity exclusively.
func claimIdentity(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, shared *suppliers.RoutingDefinition, legacy *suppliers.ListingBinding, now time.Time) error {
	if merged, err := tx.ShopProductAlias.Query().Where(shopproductalias.IDEQ(row.ID)).Exist(ctx); err != nil || merged {
		if err != nil {
			return err
		}
		return &Invalid{[]Issue{{"state", "This listing was merged into another listing for the same product and cannot be published again."}}}
	}
	if shared != nil && suppliers.SingleSource(*shared) != nil {
		return &Invalid{[]Issue{{"routing.sources", "Each product has one supplier offer. Keep one offer and remove the others before publishing."}}}
	}
	key, sources, ok := publicIdentityForRelease(shared, legacy, row.GameID)
	if !ok {
		return nil
	}
	owners, err := identityOwners(ctx, tx, row.GameID)
	if err != nil {
		return err
	}
	distinctOwner := false
	for _, owner := range owners[key] {
		if owner.ID == row.ID {
			continue
		}
		if !suppliers.DistinctSupplierProducts(sources, owner.Sources) {
			return &Invalid{[]Issue{duplicateListingIssue}}
		}
		distinctOwner = true
	}
	if distinctOwner {
		return touchSharedClaim(ctx, tx, key, row.GameID, row.ID, now)
	}
	return claimPublicIdentity(ctx, tx, key, row.GameID, row.ID, now)
}

// identityOwners maps public identity keys to the game's active (published or
// paused) supplier-backed listings, from their current releases. It finds
// listings that predate identity claims or whose sources left the import.
func identityOwners(ctx context.Context, tx *ent.Tx, gameID string) (map[string][]identityOwner, error) {
	rows, err := tx.ShopProduct.Query().Where(shopproduct.GameIDEQ(gameID), shopproduct.StateIn("published", "paused"), shopproduct.CurrentReleaseNEQ("")).Limit(5001).All(ctx)
	if err != nil {
		return nil, err
	}
	if len(rows) > 5000 {
		return nil, ErrConflict
	}
	releases, product := make([]string, 0, len(rows)), map[string]string{}
	for _, row := range rows {
		releases = append(releases, row.CurrentRelease)
		product[row.CurrentRelease] = row.ID
	}
	out := map[string][]identityOwner{}
	for start := 0; start < len(releases); start += 500 {
		batch := releases[start:min(start+500, len(releases))]
		shared, e := tx.SupplierRoutingBinding.Query().Where(supplierroutingbinding.ReleaseIDIn(batch...)).All(ctx)
		if e != nil {
			return nil, e
		}
		legacy, e := tx.SupplierBinding.Query().Where(supplierbinding.ReleaseIDIn(batch...)).All(ctx)
		if e != nil {
			return nil, e
		}
		for _, item := range shared {
			if key, sources, ok := publicIdentityForRelease(item.Data, nil, gameID); ok && item.ReleaseID != nil && product[*item.ReleaseID] == item.ShopProductID {
				out[key] = append(out[key], identityOwner{item.ShopProductID, sources})
			}
		}
		for _, item := range legacy {
			if key, sources, ok := publicIdentityForRelease(nil, item.Data, gameID); ok && item.ReleaseID != nil && product[*item.ReleaseID] == item.ShopProductID {
				out[key] = append(out[key], identityOwner{item.ShopProductID, sources})
			}
		}
	}
	return out, nil
}

// manualNexusOffers lists the Nexus offers of the game's published or paused
// listings that staff published with exactly that one Nexus offer at the
// rule's default markup. Only these are kept current, by the separate Nexus
// maintenance job: a fixed price is kept (fields are still refreshed) and a
// staff pause still wins. Nothing else from Nexus is read, created or
// published automatically.
func manualNexusOffers(ctx context.Context, tx *ent.Tx, rule *ent.ShopAutomationRule) (map[suppliers.SourceRef]bool, error) {
	rows, err := tx.ShopProduct.Query().Where(shopproduct.GameIDEQ(rule.ID), shopproduct.StateIn("published", "paused"), shopproduct.CurrentReleaseNEQ("")).Limit(5001).All(ctx)
	if err != nil {
		return nil, err
	}
	if len(rows) > 5000 {
		return nil, ErrConflict
	}
	releases, product := make([]string, 0, len(rows)), map[string]string{}
	for _, row := range rows {
		releases = append(releases, row.CurrentRelease)
		product[row.CurrentRelease] = row.ID
	}
	out := map[suppliers.SourceRef]bool{}
	add := func(sources []suppliers.SourceRef, markup int) {
		if len(sources) == 1 && sources[0].Connection == suppliers.NexusProduction && markup == rule.MarkupBps {
			out[sources[0]] = true
		}
	}
	for start := 0; start < len(releases); start += 500 {
		batch := releases[start:min(start+500, len(releases))]
		shared, e := tx.SupplierRoutingBinding.Query().Where(supplierroutingbinding.ReleaseIDIn(batch...)).All(ctx)
		if e != nil {
			return nil, e
		}
		for _, item := range shared {
			if item.Data != nil && item.ReleaseID != nil && product[*item.ReleaseID] == item.ShopProductID {
				add(suppliers.RoutingSources(*item.Data), item.Data.MarkupBPS)
			}
		}
		legacy, e := tx.SupplierBinding.Query().Where(supplierbinding.ReleaseIDIn(batch...)).All(ctx)
		if e != nil {
			return nil, e
		}
		for _, item := range legacy {
			if item.Data != nil && item.ReleaseID != nil && product[*item.ReleaseID] == item.ShopProductID {
				add(suppliers.ListingSources(*item.Data), item.Data.MarkupBPS)
			}
		}
	}
	return out, nil
}

// automationSurvivor chooses the canonical listing deterministically: an
// automation artwork/terms template (never retired, so the rule keeps working),
// then the current claim holder, then a staff-created URL, then the oldest.
func automationSurvivor(rule *ent.ShopAutomationRule, claim *ent.ShopPublicIdentity, rows []*ent.ShopProduct) *ent.ShopProduct {
	rank := func(row *ent.ShopProduct) int {
		switch {
		case slices.Contains(templateIDs(rule), row.ID):
			return 0
		case claim != nil && claim.ShopProductID == row.ID:
			return 1
		case !strings.HasPrefix(row.Slug, "auto-"):
			return 2
		default:
			return 3
		}
	}
	sorted := slices.Clone(rows)
	slices.SortFunc(sorted, func(a, b *ent.ShopProduct) int {
		if x, y := rank(a), rank(b); x != y {
			return x - y
		}
		if c := a.CreatedAt.Compare(b.CreatedAt); c != 0 {
			return c
		}
		return strings.Compare(a.ID, b.ID)
	})
	return sorted[0]
}

func templateIDs(rule *ent.ShopAutomationRule) []string {
	if rule == nil {
		return nil
	}
	out := make([]string, 0, len(rule.Templates))
	for _, id := range rule.Templates {
		out = append(out, id)
	}
	return out
}

// mergeBlocked reports listing references a merge cannot carry over safely:
// item discounts and featured offers that name a retiring listing. Staff move
// those references first; the duplicate remains an automation exception.
func mergeBlocked(ctx context.Context, tx *ent.Tx, gameID string, retired []*ent.ShopProduct) (bool, error) {
	if len(retired) == 0 {
		return false, nil
	}
	ids := make([]string, 0, len(retired))
	for _, row := range retired {
		ids = append(ids, row.ID)
	}
	rules, err := tx.Discount.Query().Where(discount.StatusIn("active", "paused", "draft")).Limit(1001).All(ctx)
	if err != nil {
		return false, err
	}
	if len(rules) > 1000 {
		return true, nil
	}
	for _, rule := range rules {
		if mentions(rule.Definition, ids) {
			return true, nil
		}
	}
	game, err := tx.Game.Get(ctx, gameID)
	if err != nil {
		return false, err
	}
	if mentions(game.Configuration, ids) {
		return true, nil
	}
	if game.CurrentRelease != "" {
		release, e := tx.CatalogRelease.Get(ctx, game.CurrentRelease)
		if e != nil {
			return false, e
		}
		if mentions(release.Configuration, ids) {
			return true, nil
		}
	}
	return false, nil
}

// mentions searches decoded JSON for an exact identifier value.
func mentions(value any, ids []string) bool {
	switch typed := value.(type) {
	case string:
		return slices.Contains(ids, typed)
	case map[string]any:
		for _, item := range typed {
			if mentions(item, ids) {
				return true
			}
		}
	case []any:
		for _, item := range typed {
			if mentions(item, ids) {
				return true
			}
		}
	}
	return false
}

// retireDuplicates moves the retiring listings' private supplier offers to the
// survivor and archives them with an alias, all inside the caller's fenced
// transaction. Orders, quotes, purchases and immutable releases keep their own
// product and release identifiers; nothing historical is rewritten or deleted.
func retireDuplicates(ctx context.Context, tx *ent.Tx, survivor *ent.ShopProduct, retired []*ent.ShopProduct, key, author string, now time.Time) error {
	for _, row := range retired {
		current, err := tx.ShopProduct.Get(ctx, row.ID)
		if err != nil {
			return err
		}
		if current.Version != row.Version || current.State != "published" || current.CurrentRelease != row.CurrentRelease || current.GameID != survivor.GameID {
			return errSkipped
		}
		links, err := tx.SupplierOfferLink.Query().Where(supplierofferlink.ShopProductIDEQ(row.ID)).Limit(257).All(ctx)
		if err != nil {
			return err
		}
		if len(links) > 256 {
			return ErrConflict
		}
		for _, link := range links {
			if !validVersion(link.Version) {
				return ErrConflict
			}
			// The link keeps its identity and enabled state; a later candidate
			// revision under the survivor records the new immutable mapping.
			if _, err = tx.SupplierOfferLink.UpdateOne(link).SetShopProductID(survivor.ID).SetUpdatedBy(author).SetUpdatedAt(now).Save(ctx); err != nil {
				return err
			}
		}
		prices, err := tx.SupplierPrice.Query().Where(supplierprice.ShopProductIDEQ(row.ID)).All(ctx)
		if err != nil {
			return err
		}
		for _, price := range prices {
			if _, err = tx.SupplierPrice.UpdateOne(price).ClearShopProductID().AddVersion(1).SetUpdatedBy(author).SetUpdatedAt(now).Save(ctx); err != nil {
				return err
			}
		}
		if _, err = tx.ShopPublicIdentity.Delete().Where(shoppublicidentity.ShopProductIDEQ(row.ID)).Exec(ctx); err != nil {
			return err
		}
		archived, err := tx.ShopProduct.UpdateOne(current).Where(shopproduct.VersionEQ(row.Version), shopproduct.StateEQ("published")).AddVersion(1).SetState("archived").SetUpdatedAt(now).Save(ctx)
		if ent.IsNotFound(err) {
			return errSkipped
		}
		if err != nil {
			return err
		}
		// Older aliases that pointed at this listing now open the survivor.
		if _, err = tx.ShopProductAlias.Update().Where(shopproductalias.CanonicalProductIDEQ(row.ID)).SetCanonicalProductID(survivor.ID).Save(ctx); err != nil {
			return err
		}
		if _, err = tx.ShopProductAlias.Create().SetID(row.ID).SetGameID(row.GameID).SetCanonicalProductID(survivor.ID).SetIdentityID(key).SetCreatedAt(now).Save(ctx); err != nil {
			return err
		}
		if _, err = tx.ShopProductEvent.Create().SetProductID(row.ID).SetVersion(archived.Version).SetAction("catalog_merged").SetActorID("").SetNote("Merged into " + survivor.Title + " (" + survivor.ID + "), the single listing for this product. The old link opens that listing.").SetCreatedAt(now).Save(ctx); err != nil {
			return err
		}
		if _, err = tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID("").SetActorReference("system:shop-catalog-automation").SetAction("shop_product_merged").SetTargetID(row.ID).SetMetadata(map[string]string{"canonical": survivor.ID, "identity": key, "previous_release": row.CurrentRelease}).SetCreatedAt(now).Save(ctx); err != nil {
			return err
		}
	}
	return nil
}

// canonicalAlias resolves an old merged listing URL to its published survivor.
func canonicalAlias(ctx context.Context, client *ent.Client, gameID, id string) (string, error) {
	alias, err := client.ShopProductAlias.Query().Where(shopproductalias.IDEQ(id), shopproductalias.GameIDEQ(gameID)).Only(ctx)
	if err != nil {
		return "", err
	}
	return alias.CanonicalProductID, nil
}
