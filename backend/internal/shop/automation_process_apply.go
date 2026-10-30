package shop

import (
	"context"
	"slices"
	"strconv"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproduct"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierofferlink"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func (s *Store) automationSourcesCurrent(ctx context.Context, tx *ent.Tx, group automationGroup) error {
	for _, source := range group.sources {
		previous := source.connection
		conn, err := tx.SupplierConnection.Get(ctx, previous.ID)
		if err != nil {
			return err
		}
		if conn.Version != previous.Version || conn.CurrentImport != previous.CurrentImport || conn.MerchantID != previous.MerchantID || conn.PurchasesEnabled != previous.PurchasesEnabled || !s.supplier.MerchantConfigured(suppliers.Connection(conn.ID), conn.MerchantID) {
			return errSkipped
		}
		run, err := tx.SupplierImport.Get(ctx, conn.CurrentImport)
		if err != nil {
			return err
		}
		if run.State != "complete" || run.ConnectionID != conn.ID || run.MerchantID != conn.MerchantID || !run.UpdatedAt.After(s.now().Add(-time.Hour)) {
			return errSkipped
		}
		item, err := tx.SupplierItem.Get(ctx, source.item.ID)
		if err != nil {
			return err
		}
		if item.ImportID != run.ID || item.ConnectionID != conn.ID || item.ProductID != source.item.ProductID || !sameDocument(item.Data, source.item.Data) {
			return errSkipped
		}
	}
	return nil
}

func (s *Store) automationApply(ctx context.Context, ruleID string, version int, lease string, group automationGroup, seen automationRead, observations []suppliers.Observation, retail RoutingRetail) (status string, err error) {
	err = s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		rule, _, e := s.automationProcessFence(ctx, tx, ruleID, version, lease)
		if e != nil {
			return e
		}
		if e = s.automationSourcesCurrent(ctx, tx, group); e != nil {
			return e
		}
		row, retired, registry, e := automationExisting(ctx, tx, rule, group)
		if e != nil {
			return e
		}
		if e = s.automationApplyFence(ctx, tx, seen, row, registry); e != nil {
			return e
		}
		if !automationSameOwners(seen.retired, retired) {
			return errSkipped
		}
		if e = s.automationMergeReady(ctx, tx, group, row, retired); e != nil {
			return e
		}
		currentLinks, currentPrices, e := automationPrepareLinks(ctx, tx, rule, group, seen)
		if e != nil {
			return e
		}
		if !sameDocument(currentPrices, seen.priceVersions) || !automationSameRouting(currentLinks.definition, seen.prepared.definition) {
			return errSkipped
		}
		allowed, e := s.routingPermissions(ctx, tx, seen.prepared.definition)
		if e != nil {
			return e
		}
		if !slices.Equal(allowed, seen.allowed) {
			return errSkipped
		}
		fresh, e := RoutingRetailPreview(seen.prepared.definition, observations, retail.Quantity, s.now())
		if e != nil || !sameDocument(fresh, retail) {
			return errSkipped
		}
		base := seen.value
		if !seen.newProduct && seen.oldShared != nil && base.Description == automationDescription(suppliers.AutomaticMapping{Identity: seen.oldShared.Identity, Title: group.mapping.Title, RegionLabel: group.mapping.RegionLabel}) {
			// Generated wording follows the public restrictions; staff-edited copy is kept.
			base.Description = automationDescription(group.mapping)
		}
		value, e := automationPublicValue(base, seen.prepared.definition, retail.AmountMinor, group.mapping.RegionLabel)
		if e != nil {
			return e
		}
		if e = checkArtwork(ctx, tx.Client(), value); e != nil {
			return e
		}
		data, e := document(value)
		if e != nil {
			return e
		}
		now := s.now()
		if seen.newProduct {
			row, e = tx.ShopProduct.Create().SetID(seen.row.ID).SetGameID(rule.ID).SetGameName(seen.row.GameName).SetSlug("auto-" + group.digest[:32]).SetTitle(value.Title).SetDraft(data).SetSourcingMode("shared").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
			if e != nil {
				return e
			}
		}
		if e = retireDuplicates(ctx, tx, row, retired, group.digest, rule.UpdatedBy, now); e != nil {
			return e
		}
		if e = s.automationPersistLinks(ctx, tx, row.ID, rule.UpdatedBy, seen.prepared); e != nil {
			return e
		}
		next := seen.prepared.definition
		next.Pricing = &suppliers.RoutingPublicationEvidence{Quantity: retail.Quantity, ObservedAt: now, Observations: append([]suppliers.Observation{}, observations...)}
		if suppliers.ValidateRoutingDefinition(next) != nil || suppliers.SingleSource(next) != nil {
			return ErrInvalid
		}
		release, e := tx.ShopProductRelease.Create().SetProductID(row.ID).SetVersion(row.Version + 1).SetData(data).SetCreatedAt(now).Save(ctx)
		if e != nil {
			return e
		}
		if _, e = tx.SupplierRoutingBinding.Create().SetID(release.ID).SetReleaseID(release.ID).SetShopProductID(row.ID).SetData(&next).SetCreatedAt(now).Save(ctx); e != nil {
			return e
		}
		// Conditional on the fenced version and state: a staff pause or archive
		// committed after this transaction's snapshot is never overwritten.
		expected := "published"
		if seen.newProduct {
			expected = "draft"
		}
		update := tx.ShopProduct.UpdateOne(row).Where(shopproduct.VersionEQ(row.Version), shopproduct.StateEQ(expected)).AddVersion(1).SetState("published").SetCurrentRelease(release.ID).SetUpdatedAt(now)
		if seen.copyPrivateDraft {
			update.SetSourcingMode("shared").SetDraft(data).SetTitle(value.Title)
			if e = automationPrivateBinding(ctx, tx, row.ID, seen.prepared.definition, now); e != nil {
				return e
			}
		}
		row, e = update.Save(ctx)
		if ent.IsNotFound(e) {
			return errSkipped
		}
		if e != nil {
			return e
		}
		if e = claimPublicIdentity(ctx, tx, group.digest, rule.ID, row.ID, now); e != nil {
			return e
		}
		if e = s.automationReview(ctx, tx, row, release.ID, lease, next, retail); e != nil {
			return e
		}
		status = "updated"
		if seen.newProduct {
			status = "published"
		}
		if len(retired) > 0 {
			status = "merged"
		}
		if _, e = tx.ShopProductEvent.Create().SetProductID(row.ID).SetVersion(row.Version).SetAction("catalog_automated").SetActorID("").SetNote("Published under the saved game catalog rule.").SetCreatedAt(now).Save(ctx); e != nil {
			return e
		}
		_, e = tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID("").SetActorReference("system:shop-catalog-automation").SetAction("shop_product_automated").SetTargetID(row.ID).SetMetadata(map[string]string{"rule": rule.ID, "rule_version": strconv.Itoa(rule.Version), "identity": group.digest, "release": release.ID, "result": status, "retired": strconv.Itoa(len(retired))}).SetCreatedAt(now).Save(ctx)
		return e
	})
	return status, err
}

func automationSameOwners(a, b []*ent.ShopProduct) bool {
	return slices.EqualFunc(a, b, func(x, y *ent.ShopProduct) bool {
		return x.ID == y.ID && x.Version == y.Version && x.CurrentRelease == y.CurrentRelease && x.State == y.State
	})
}

func (s *Store) automationApplyFence(ctx context.Context, tx *ent.Tx, seen automationRead, row *ent.ShopProduct, registry *ent.ShopPublicIdentity) error {
	for id, version := range seen.priceVersions {
		price, err := tx.SupplierPrice.Get(ctx, id)
		if err != nil {
			return err
		}
		if price.Version != version {
			return errSkipped
		}
	}
	if seen.newProduct {
		if row != nil || registry != nil {
			return errSkipped
		}
		current, err := tx.ShopProduct.Get(ctx, seen.template.ID)
		if err != nil {
			return err
		}
		if current.Version != seen.template.Version || current.CurrentRelease != seen.template.CurrentRelease || current.State != "published" {
			return errSkipped
		}
	} else {
		if row == nil || row.ID != seen.row.ID || row.Version != seen.row.Version || row.State != "published" || row.CurrentRelease != seen.row.CurrentRelease || (seen.registry == nil) != (registry == nil) {
			return errSkipped
		}
		if err := s.automationQuoteFence(ctx, tx, row); err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) automationPersistLinks(ctx context.Context, tx *ent.Tx, productID, author string, prepared preparedRouting) error {
	all, err := tx.SupplierOfferLink.Query().Where(supplierofferlink.ShopProductIDEQ(productID)).Limit(257).All(ctx)
	if err != nil {
		return err
	}
	count := len(all)
	for _, item := range prepared.links {
		if item.row == nil {
			count++
		}
	}
	if count > 256 {
		return ErrConflict
	}
	for _, item := range prepared.links {
		candidate := item.candidate
		binding := candidate.Mapping.Binding
		current, e := tx.SupplierOfferLink.Query().Where(supplierofferlink.ConnectionIDEQ(string(binding.Connection)), supplierofferlink.MerchantIDEQ(binding.MerchantID), supplierofferlink.ProductIDEQ(binding.Product.ID), supplierofferlink.OfferIDEQ(binding.OfferID)).Only(ctx)
		if e != nil && !ent.IsNotFound(e) {
			return e
		}
		if (item.row == nil) != (current == nil) || current != nil && (current.ID != item.row.ID || current.Version != item.row.Version || !current.Enabled || current.ShopProductID != productID) {
			return errSkipped
		}
		now := s.now()
		if current == nil {
			_, e = tx.SupplierOfferLink.Create().SetID(candidate.LinkID).SetShopProductID(productID).SetConnectionID(string(binding.Connection)).SetMerchantID(binding.MerchantID).SetProductID(binding.Product.ID).SetOfferID(binding.OfferID).SetVersion(candidate.Revision).SetCurrentRevision(item.revisionID).SetEnabled(true).SetCreatedBy(author).SetUpdatedBy(author).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
		} else {
			_, e = tx.SupplierOfferLink.UpdateOne(current).SetVersion(candidate.Revision).SetCurrentRevision(item.revisionID).SetUpdatedBy(author).SetUpdatedAt(now).Save(ctx)
		}
		if e != nil {
			return e
		}
		// The revision records the offer's own exact identity and restrictions.
		digest, e := suppliers.IdentityDigest(candidate.Mapping.Identity)
		if e != nil {
			return e
		}
		if _, e = tx.SupplierOfferRevision.Create().SetID(item.revisionID).SetLinkID(candidate.LinkID).SetVersion(candidate.Revision).SetIdentityDigest(digest).SetData(&candidate.Mapping).SetCreatedBy(author).SetCreatedAt(now).Save(ctx); e != nil {
			return e
		}
	}
	// Missing imports leave old link ownership in place, without re-enabling a
	// staff-disabled source. Only the new immutable release's candidates apply.
	return nil
}

func (s *Store) automationReview(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, releaseID, lease string, value suppliers.RoutingDefinition, retail RoutingRetail) error {
	previous, err := tx.SupplierPriceReview.Get(ctx, row.ID)
	if err != nil && !ent.IsNotFound(err) {
		return err
	}
	seen := routingPriceRead{productID: row.ID, releaseID: releaseID, version: row.Version, definition: value, value: Definition{Variants: []Variant{{UnitAmountMinor: retail.AmountMinor}}}}
	outcome := routingPriceOutcome{definition: value, amount: retail.AmountMinor, cost: string(retail.HighestCost), status: priceCurrent}
	_, err = s.writeRoutingPriceReview(ctx, tx, row.ID, releaseID, lease, seen, outcome, previous)
	return err
}
