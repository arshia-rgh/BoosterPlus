package shop

import (
	"context"
	"slices"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

type routingPublicationRead struct {
	definition   suppliers.RoutingDefinition
	allowed      []bool
	observations []suppliers.Observation
}

// prepareRoutingPublication authorizes private source reads before contacting
// any supplier. The final recent-verification transaction repeats every check.
func (s *Store) prepareRoutingPublication(ctx context.Context, p *identity.Principal, id string, version int) (*routingPublicationRead, error) {
	var out *routingPublicationRead
	err := s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, _ *identity.Principal) error {
		row, e := tx.ShopProduct.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.Version != version {
			return ErrConflict
		}
		if row.SourcingMode != "shared" {
			return nil
		}
		value, e := definition(row.Draft)
		if e != nil {
			return e
		}
		binding, allowed, e := s.routingPublicationAuthority(ctx, tx, row, value)
		if e != nil {
			return e
		}
		out = &routingPublicationRead{definition: *binding, allowed: allowed}
		return nil
	})
	if err != nil || out == nil {
		return out, err
	}
	quantity, err := RoutingQuantity(out.definition)
	if err != nil {
		return nil, err
	}
	out.observations, err = s.supplier.ObserveEligibleOffers(ctx, out.definition, quantity.Min, out.allowed)
	return out, err
}

func (s *Store) routingPublicationAuthority(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, value Definition) (*suppliers.RoutingDefinition, []bool, error) {
	if s.supplier == nil || row.SourcingMode != "shared" || row.State == "archived" {
		return nil, nil, ErrConflict
	}
	if issues := validateCurrentPublication(value); len(issues) != 0 {
		return nil, nil, &Invalid{issues}
	}
	binding, err := routingPrevious(ctx, tx, row)
	if err != nil {
		return nil, nil, err
	}
	if binding == nil || binding.Data.Identity.GameID != row.GameID || binding.Data.Pricing != nil || !RoutingPublicMatches(value, *binding.Data) || len(value.Variants) != 1 || !value.Variants[0].Enabled || value.Variants[0].Currency != "USD" || value.Variants[0].MinQuantity != 1 || value.Variants[0].MaxQuantity != 1 {
		return nil, nil, ErrConflict
	}
	if err = routingAdoptionAuthority(ctx, tx, row.ID, *binding.Data); err != nil {
		return nil, nil, err
	}
	if err = checkArtwork(ctx, tx.Client(), value); err != nil {
		return nil, nil, err
	}
	game, err := tx.Game.Get(ctx, row.GameID)
	if err != nil {
		return nil, nil, err
	}
	if game.Archived {
		return nil, nil, ErrConflict
	}
	allowed, err := s.routingPermissions(ctx, tx, *binding.Data)
	if err != nil {
		return nil, nil, err
	}
	if !slices.Contains(allowed, true) {
		return nil, nil, ErrConflict
	}
	return binding.Data, allowed, nil
}

func (s *Store) routingPermissions(ctx context.Context, tx *ent.Tx, value suppliers.RoutingDefinition) ([]bool, error) {
	allowed := make([]bool, len(value.Candidates))
	if s.supplier == nil {
		return allowed, nil
	}
	for i, candidate := range value.Candidates {
		binding := candidate.Mapping.Binding
		connection, err := tx.SupplierConnection.Get(ctx, string(binding.Connection))
		if ent.IsNotFound(err) {
			continue
		}
		if err != nil {
			return nil, err
		}
		// An offer whose restrictions exceed the public terms is never selected
		// for a customer, so it sets neither the price nor availability.
		allowed[i] = connection.PurchasesEnabled && connection.MerchantID == binding.MerchantID && s.supplier.CanPurchaseProduct(&binding) && suppliers.OfferEligible(value.Identity, candidate.Mapping.Identity)
	}
	return allowed, nil
}

func (s *Store) finishRoutingPublication(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, value Definition, read *routingPublicationRead) (Definition, *suppliers.RoutingDefinition, error) {
	if read == nil {
		return Definition{}, nil, ErrConflict
	}
	current, allowed, err := s.routingPublicationAuthority(ctx, tx, row, value)
	if err != nil {
		return Definition{}, nil, err
	}
	if !routingDefinitionEqual(current, &read.definition) || !slices.Equal(allowed, read.allowed) {
		return Definition{}, nil, ErrConflict
	}
	quantity, err := RoutingQuantity(*current)
	if err != nil {
		return Definition{}, nil, err
	}
	now := s.now().UTC()
	retail, err := RoutingRetailPreview(*current, read.observations, quantity.Min, now)
	if err != nil {
		return Definition{}, nil, err
	}
	next := *current
	next.Pricing = &suppliers.RoutingPublicationEvidence{Quantity: quantity.Min, ObservedAt: now, Observations: append([]suppliers.Observation(nil), read.observations...)}
	if suppliers.ValidateRoutingDefinition(next) != nil {
		return Definition{}, nil, ErrConflict
	}
	if suppliers.SingleSource(next) != nil {
		return Definition{}, nil, &Invalid{[]Issue{{"routing.sources", "Each product has one supplier offer. Keep one offer and remove the others before publishing."}}}
	}
	value.Variants = append([]Variant(nil), value.Variants...)
	value.Variants[0].UnitAmountMinor = retail.AmountMinor
	return value, &next, nil
}
