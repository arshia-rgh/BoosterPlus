package shop

import (
	"context"
	"encoding/json"
	"slices"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierquote"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingquote"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// QuoteRouting records an unpaid shared quote. The supplier comparison happens
// outside SQL; the normal customer transaction rechecks the exact publication,
// identity and current buying permissions before capturing its price. This
// method neither selects a supplier nor creates an order or payment.
func (s *Store) QuoteRouting(ctx context.Context, p *identity.Principal, slug, id, releaseID, quantity string) (out SupplierQuoteView, err error) {
	if !validID(id) || !validID(releaseID) || len(quantity) > 64 {
		return out, ErrInvalid
	}
	var reviewed *suppliers.RoutingDefinition
	var allowed []bool
	err = s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		if e := supplierCustomer(current); e != nil {
			return e
		}
		if e := routingQuoteLimit(ctx, tx, current.User.ID, s.now()); e != nil {
			return e
		}
		var e error
		_, reviewed, allowed, e = s.checkoutRouting(ctx, tx, slug, id, releaseID)
		return e
	})
	if err != nil {
		return out, err
	}
	// A release linking two different products of one supplier is never
	// quoted: either offer could be bought for the other product.
	if suppliers.SingleOfferPerSupplier(*reviewed) != nil {
		return out, suppliers.ErrUnavailable
	}
	quantityRules, err := RoutingQuantity(*reviewed)
	if err != nil || suppliers.ValidateQuantity(quantityRules, suppliers.Decimal(quantity)) != nil {
		return out, &Invalid{[]Issue{{"quantity", "Choose a quantity within this product’s limits and step."}}}
	}
	observations, err := s.supplier.ObserveEligibleOffers(ctx, *reviewed, suppliers.Decimal(quantity), allowed)
	if err != nil {
		return out, err
	}
	err = s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		if e := supplierCustomer(current); e != nil {
			return e
		}
		if e := routingQuoteLimit(ctx, tx, current.User.ID, s.now()); e != nil {
			return e
		}
		product, fresh, currentAllowed, e := s.checkoutRouting(ctx, tx, slug, id, releaseID)
		if e != nil {
			return e
		}
		if !routingDefinitionEqual(reviewed, fresh) || !slices.Equal(allowed, currentAllowed) {
			return ErrConflict
		}
		now := s.now().UTC().Truncate(time.Microsecond)
		retail, e := RoutingRetailPreview(*fresh, observations, suppliers.Decimal(quantity), now)
		if e != nil {
			return e
		}
		set, e := discounts.Load(ctx, tx.Client(), now)
		if e != nil {
			return e
		}
		best, e := supplierSale(set, product, retail.AmountMinor, retail.HighestCost)
		if e != nil {
			return e
		}
		price := discounts.View("USD", mustMinor(retail.AmountMinor), best)
		var adjustment map[string]any
		if captured := discounts.Capture(best); captured != nil {
			adjustment, e = snapshot(captured)
			if e != nil {
				return e
			}
		}
		captured := suppliers.RoutingSnapshot{
			Version: 1, Identity: fresh.Identity, Fields: fresh.Fields, Candidates: fresh.Candidates,
			Quantity: suppliers.Decimal(quantity), MaximumCost: retail.HighestCost, HighestCost: retail.HighestCost,
			AmountMinor: price.AmountMinor, OriginalMinor: retail.AmountMinor, Discount: adjustment,
			CapturedAt: now, Observations: observations, MarkupBPS: fresh.MarkupBPS, OverrideMinor: fresh.OverrideMinor,
		}
		if suppliers.ValidateRoutingSnapshot(captured) != nil {
			return ErrConflict
		}
		expires := now.Add(2 * time.Minute)
		for _, observation := range observations {
			if observation.ExpiresAt.Before(expires) {
				expires = observation.ExpiresAt
			}
		}
		if !expires.After(now) {
			return ErrConflict
		}
		create := tx.SupplierRoutingQuote.Create().SetUserID(current.User.ID).SetShopProductID(id).SetReleaseID(releaseID).SetData(&captured).SetExpiresAt(expires).SetCreatedAt(now)
		if len(adjustment) != 0 {
			create.SetDiscount(adjustment)
		}
		quote, e := create.Save(ctx)
		if e != nil {
			return e
		}
		out = SupplierQuoteView{ID: quote.ID, ProductID: id, ReleaseID: releaseID, Quantity: quantity, AmountMinor: price.AmountMinor, Currency: "USD", ExpiresAt: expires, Testing: fresh.Candidates[0].Mapping.Binding.Connection.Testing(), OriginalMinor: price.OriginalMinor, Discount: price.Discount}
		return nil
	})
	return out, err
}

// checkoutRouting reads the immutable release rather than the editable source
// links. Saving a future draft must not mutate an already published contract.
func (s *Store) checkoutRouting(ctx context.Context, tx *ent.Tx, slug, id, releaseID string) (PublicProduct, *suppliers.RoutingDefinition, []bool, error) {
	if s.supplier == nil {
		return PublicProduct{}, nil, nil, ErrConflict
	}
	game, err := publicGame(ctx, tx.Client(), slug)
	if err != nil {
		return PublicProduct{}, nil, nil, err
	}
	row, err := tx.ShopProduct.Get(ctx, id)
	if err != nil {
		return PublicProduct{}, nil, nil, err
	}
	if row.GameID != game.ID || row.State != "published" || row.CurrentRelease != releaseID {
		return PublicProduct{}, nil, nil, ErrConflict
	}
	release, err := tx.ShopProductRelease.Get(ctx, releaseID)
	if err != nil {
		return PublicProduct{}, nil, nil, err
	}
	value, err := definition(release.Data)
	if err != nil || release.ProductID != id || len(Validate(value, true)) != 0 || len(value.Variants) != 1 || !value.Variants[0].Enabled || value.Variants[0].Currency != "USD" || value.Variants[0].MinQuantity != 1 || value.Variants[0].MaxQuantity != 1 {
		return PublicProduct{}, nil, nil, ErrConflict
	}
	binding, err := tx.SupplierRoutingBinding.Get(ctx, releaseID)
	if err != nil {
		return PublicProduct{}, nil, nil, err
	}
	if binding.ShopProductID != id || binding.ReleaseID == nil || *binding.ReleaseID != releaseID || binding.Data == nil || binding.Data.Identity.GameID != game.ID || !RoutingPublicMatches(value, *binding.Data) {
		return PublicProduct{}, nil, nil, ErrConflict
	}
	if _, e := tx.SupplierBinding.Get(ctx, releaseID); !ent.IsNotFound(e) {
		if e != nil {
			return PublicProduct{}, nil, nil, e
		}
		return PublicProduct{}, nil, nil, ErrConflict
	}
	if permitted, e := s.automationPermits(ctx, tx.Client(), id, releaseID); e != nil || !permitted {
		if e != nil {
			return PublicProduct{}, nil, nil, e
		}
		return PublicProduct{}, nil, nil, ErrConflict
	}
	allowed, err := s.routingPermissions(ctx, tx, *binding.Data)
	if err != nil {
		return PublicProduct{}, nil, nil, err
	}
	if !slices.Contains(allowed, true) {
		return PublicProduct{}, nil, nil, ErrConflict
	}
	product := PublicProduct{ID: id, GameID: game.ID, GameSlug: game.Slug, ReleaseID: releaseID, Version: release.Version, Definition: value, Available: map[string]int{}, SupplierAvailable: true}
	return product, binding.Data, allowed, nil
}

func routingDefinitionEqual(a, b *suppliers.RoutingDefinition) bool {
	if a == nil || b == nil {
		return a == b
	}
	x, y := *a, *b
	// Accepted quotes carry their own observations. Only display-price evidence
	// is excluded; all reviewed mapping and pricing-rule authority stays exact.
	x.Pricing, y.Pricing = nil, nil
	left, e1 := json.Marshal(x)
	right, e2 := json.Marshal(y)
	return e1 == nil && e2 == nil && string(left) == string(right)
}

func routingQuoteLimit(ctx context.Context, tx *ent.Tx, userID string, now time.Time) error {
	legacy, err := tx.SupplierQuote.Query().Where(supplierquote.UserIDEQ(userID), supplierquote.ExpiresAtGT(now)).Count(ctx)
	if err != nil {
		return err
	}
	shared, err := tx.SupplierRoutingQuote.Query().Where(supplierroutingquote.UserIDEQ(userID), supplierroutingquote.ExpiresAtGT(now)).Count(ctx)
	if err != nil {
		return err
	}
	if legacy+shared >= 20 {
		return identity.ErrLimited
	}
	return nil
}
