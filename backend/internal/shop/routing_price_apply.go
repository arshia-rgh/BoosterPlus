package shop

import (
	"context"
	"strconv"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
)

func (s *Store) applyRoutingPrice(ctx context.Context, runID, lease string, seen routingPriceRead, outcome routingPriceOutcome) (status string, err error) {
	err = s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		if _, e := s.routingPriceFence(ctx, tx, runID, lease); e != nil {
			return e
		}
		row, e := tx.ShopProduct.Get(ctx, seen.productID)
		if e != nil {
			return e
		}
		if e = s.routingPriceAuthority(ctx, tx, row, seen); e != nil {
			return e
		}
		previous, e := tx.SupplierPriceReview.Get(ctx, row.ID)
		if e != nil && !ent.IsNotFound(e) {
			return e
		}
		// The pre-read review version fences overlapping windows even when a
		// newer comparison kept the release and amount unchanged. A timestamp
		// captured after GET cannot establish which upstream read started first.
		if previous == nil && seen.reviewVersion != 0 || previous != nil && previous.Version != seen.reviewVersion {
			return errSkipped
		}
		// An older overlapping run never overwrites a newer observation, even
		// when its rounded retail amount did not create a replacement release.
		if previous != nil && previous.CheckedAt.After(outcome.definition.Pricing.ObservedAt) {
			return errSkipped
		}
		if e = routingObservationsMatch(outcome.definition, outcome.definition.Pricing.Observations, outcome.definition.Pricing.Quantity, s.now()); e != nil {
			return errSkipped
		}
		releaseID := seen.releaseID
		if !routingPriceEvidenceEqual(seen.definition.Pricing, outcome.definition.Pricing) || outcome.amount != seen.value.Variants[0].UnitAmountMinor {
			releaseID, e = s.publishRoutingPrice(ctx, tx, row, seen, outcome, runID)
			if publicationProblem(e) {
				// Invalid current artwork/terms cannot manufacture a release or
				// erase a financial observation. Keep the old amount under a hold.
				outcome.status, outcome.hold, outcome.attention = priceRefresh, priceRefresh, true
				outcome.amount, releaseID, e = seen.value.Variants[0].UnitAmountMinor, seen.releaseID, nil
			}
			if e != nil {
				return e
			}
		}
		status, e = s.writeRoutingPriceReview(ctx, tx, row.ID, releaseID, runID, seen, outcome, previous)
		return e
	})
	return status, err
}

// publishRoutingPrice preserves authored copy and every private draft field.
// Only a new public price/evidence revision is created, including fixed-price
// cost updates and exclusions whose retail rounding is unchanged.
func (s *Store) publishRoutingPrice(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, seen routingPriceRead, outcome routingPriceOutcome, runID string) (string, error) {
	current, err := tx.ShopProductRelease.Get(ctx, seen.releaseID)
	if err != nil {
		return "", err
	}
	if current.ProductID != row.ID {
		return "", ErrConflict
	}
	value, err := definition(current.Data)
	if err != nil {
		return "", err
	}
	if !routingAdoptionEqual(value, seen.value) || !RoutingPublicMatches(value, outcome.definition) {
		return "", ErrConflict
	}
	value.Variants = append([]Variant(nil), value.Variants...)
	value.Variants[0].UnitAmountMinor = outcome.amount
	if issues := validateCurrentPublication(value); len(issues) != 0 {
		return "", &Invalid{issues}
	}
	if err = checkArtwork(ctx, tx.Client(), value); err != nil {
		return "", err
	}
	game, err := tx.Game.Get(ctx, row.GameID)
	if err != nil {
		return "", err
	}
	if game.Archived {
		return "", errSkipped
	}
	data, err := document(value)
	if err != nil {
		return "", err
	}
	now := s.now()
	release, err := tx.ShopProductRelease.Create().SetProductID(row.ID).SetVersion(row.Version + 1).SetData(data).SetCreatedAt(now).Save(ctx)
	if ent.IsConstraintError(err) {
		return "", ErrConflict
	}
	if err != nil {
		return "", err
	}
	if _, err = tx.SupplierRoutingBinding.Create().SetID(release.ID).SetReleaseID(release.ID).SetShopProductID(row.ID).SetData(&outcome.definition).SetCreatedAt(now).Save(ctx); err != nil {
		return "", err
	}
	row, err = tx.ShopProduct.UpdateOne(row).AddVersion(1).SetCurrentRelease(release.ID).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		return "", err
	}
	if _, err = tx.ShopProductEvent.Create().SetProductID(row.ID).SetVersion(row.Version).SetAction("supplier_repriced").SetActorID("").SetNote("Automatic shared-source price and availability review.").SetCreatedAt(now).Save(ctx); err != nil {
		return "", err
	}
	_, err = tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID("").SetActorReference("system:supplier-routing-price-sync").SetAction("shop_product_supplier_repriced").SetTargetID(row.ID).SetMetadata(map[string]string{"run": runID, "release": release.ID, "version": strconv.Itoa(row.Version), "from_minor": seen.value.Variants[0].UnitAmountMinor, "to_minor": outcome.amount}).SetCreatedAt(now).Save(ctx)
	return release.ID, err
}

func (s *Store) writeRoutingPriceReview(ctx context.Context, tx *ent.Tx, id, releaseID, runID string, seen routingPriceRead, outcome routingPriceOutcome, previous *ent.SupplierPriceReview) (string, error) {
	now := s.now()
	next, automation := routingReview(seen, outcome, previous, releaseID, now)
	if previous == nil {
		_, err := tx.SupplierPriceReview.Create().SetID(id).SetConnectionID(routingPriceConnection).SetReleaseID(releaseID).SetVersion(next.Version).SetStatus(next.Status).SetAttention(next.Attention).SetQuantity(next.Quantity).SetBaselineTotal(next.Baseline).SetSupplierTotal(next.Supplier).SetSellingMinor(next.Selling).SetFailures(next.Failures).SetRunID(runID).SetCheckedAt(now).SetNillableDetectedAt(next.DetectedAt).SetNillableRepricedAt(next.RepricedAt).SetRepricedFromMinor(next.FromMinor).SetRepricedToMinor(next.ToMinor).SetRepricedFromTotal(next.FromTotal).SetRepricedToTotal(next.ToTotal).SetAutomation(&automation).SetUpdatedAt(now).Save(ctx)
		return next.Status, err
	}
	update := tx.SupplierPriceReview.UpdateOne(previous).SetVersion(next.Version).SetConnectionID(routingPriceConnection).SetReleaseID(releaseID).SetStatus(next.Status).SetAttention(next.Attention).SetQuantity(next.Quantity).SetBaselineTotal(next.Baseline).SetSupplierTotal(next.Supplier).SetSellingMinor(next.Selling).SetFailures(next.Failures).SetRunID(runID).SetCheckedAt(now).SetAutomation(&automation).ClearNextCheckAt().SetUpdatedAt(now).SetNillableRepricedAt(next.RepricedAt).SetRepricedFromMinor(next.FromMinor).SetRepricedToMinor(next.ToMinor).SetRepricedFromTotal(next.FromTotal).SetRepricedToTotal(next.ToTotal)
	if next.DetectedAt == nil {
		update.ClearDetectedAt()
	} else {
		update.SetDetectedAt(*next.DetectedAt)
	}
	if next.Attention != "acknowledged" {
		update.SetAcknowledgedBy("").ClearAcknowledgedAt()
	}
	_, err := update.Save(ctx)
	return next.Status, err
}
