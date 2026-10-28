package shop

import (
	"strconv"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// RoutingPublic projects an explicitly reviewed definition without copying any
// source names, native identifiers, imported costs or provider country claims.
// It neither adopts a draft nor grants publication or purchase authority.
func RoutingPublic(value suppliers.RoutingDefinition) (*SupplierProduct, error) {
	if suppliers.ValidateRoutingDefinition(value) != nil {
		return nil, ErrInvalid
	}
	quantity, err := RoutingQuantity(value)
	if err != nil {
		return nil, err
	}
	testing := value.Candidates[0].Mapping.Binding.Connection.Testing()
	for _, candidate := range value.Candidates {
		binding := candidate.Mapping.Binding
		offer := routingDefinitionOffer(candidate)
		if binding.Connection != suppliers.NexusProduction && binding.Connection != suppliers.NexusSandbox && binding.Connection != suppliers.FazerProduction {
			return nil, ErrInvalid
		}
		if binding.Connection.Testing() != testing || !supplierMethod(binding.Product, offer, value.Identity.Delivery) {
			return nil, ErrInvalid
		}
	}
	fields := make([]suppliers.Field, len(value.Fields))
	for i, field := range value.Fields {
		field.Pattern = "" // Canonical and source expressions stay server-side.
		field.Min, field.Max, field.Step = routingCopyDecimal(field.Min), routingCopyDecimal(field.Max), routingCopyDecimal(field.Step)
		field.Options = append([]suppliers.Option(nil), field.Options...)
		fields[i] = field
	}
	return &SupplierProduct{
		Method: value.Identity.Delivery, Quantity: quantity, Fields: fields, Testing: testing,
		Region: suppliers.Region{Global: strings.EqualFold(value.Identity.Region, "global"), Regions: []string{value.Identity.Region}},
	}, nil
}

// RoutingPublicMatches compares only the derived customer requirements. The
// caller must separately bind the immutable release, game and authored terms.
func RoutingPublicMatches(value Definition, reviewed suppliers.RoutingDefinition) bool {
	projected, err := RoutingPublic(reviewed)
	return err == nil && sameSupplier(value.Supplier, projected)
}

func routingCopyDecimal(value *suppliers.Decimal) *suppliers.Decimal {
	if value == nil {
		return nil
	}
	result := *value
	return &result
}

func routingDefinitionOffer(value suppliers.RoutingCandidate) suppliers.Offer {
	for _, offer := range value.Mapping.Binding.Product.Offers {
		if offer.ID == value.Mapping.Binding.OfferID {
			return offer
		}
	}
	return suppliers.Offer{} // ValidateRoutingDefinition rejects this case.
}

// RoutingQuantity returns the exact common quantity contract shared by shop
// presentation, catalog references, discounts and immutable supplier quotes.
func RoutingQuantity(value suppliers.RoutingDefinition) (suppliers.Quantity, error) {
	quantity, err := suppliers.RoutingQuantity(value)
	if err != nil {
		return suppliers.Quantity{}, ErrInvalid
	}
	return quantity, nil
}

// RoutingRetail is a private arithmetic result for the normal quote/discount
// transaction. HighestCost and DiscountFloorMinor must never reach customers.
type RoutingRetail struct {
	AmountMinor        string            `json:"amount_minor"`
	Quantity           suppliers.Decimal `json:"quantity"`
	HighestCost        suppliers.Decimal `json:"-"`
	DiscountFloorMinor string            `json:"-"`
}

// RoutingRetailPreview prices only complete, current observations of the exact
// reviewed candidate set. Imported catalog costs are not fresh evidence. It
// does not apply discounts or grant a purchase; callers retain the returned
// ceiling/floor through their normal authenticated discount and quote flow.
// Like the private catalog reference, totals below USD 1 are rejected rather
// than silently raised, preserving the existing immutable snapshot arithmetic.
func RoutingRetailPreview(value suppliers.RoutingDefinition, observations []suppliers.Observation, quantity suppliers.Decimal, now time.Time) (RoutingRetail, error) {
	public, err := RoutingPublic(value)
	if err != nil || suppliers.ValidateQuantity(public.Quantity, quantity) != nil {
		return RoutingRetail{}, ErrInvalid
	}
	if err = routingObservationsMatch(value, observations, quantity, now); err != nil {
		return RoutingRetail{}, err
	}
	override := value.OverrideMinor
	if override != "" {
		override, err = suppliers.Price("1", quantity, 0, override)
		if err != nil {
			return RoutingRetail{}, err
		}
	}
	amount, highest, err := suppliers.RetailForOffers(observations, value.MarkupBPS, override, now)
	if err != nil {
		return RoutingRetail{}, err
	}
	floor, floorOK := discounts.CostCents(highest)
	cents, amountOK := discounts.ParseMinor(amount)
	if !floorOK || !amountOK {
		return RoutingRetail{}, ErrInvalid
	}
	result := RoutingRetail{AmountMinor: amount, Quantity: quantity, HighestCost: highest, DiscountFloorMinor: strconv.FormatInt(max(floor, discounts.MinimumTotal), 10)}
	if cents < discounts.MinimumTotal {
		return result, &Invalid{[]Issue{{"routing.pricing", "The total must be at least USD 1.00. Review the price or quantity."}}}
	}
	return result, nil
}

func routingObservationsMatch(value suppliers.RoutingDefinition, observations []suppliers.Observation, quantity suppliers.Decimal, now time.Time) error {
	if now.IsZero() || len(observations) != len(value.Candidates) {
		return suppliers.ErrEvidence
	}
	candidates := make(map[string]suppliers.RoutingCandidate, len(value.Candidates))
	for _, candidate := range value.Candidates {
		candidates[candidate.LinkID] = candidate
	}
	for _, observation := range observations {
		candidate, ok := candidates[observation.CandidateID]
		if !ok || observation.Revision != candidate.Revision || observation.Preference != candidate.Preference || !suppliers.Equal(observation.Quantity, quantity) || observation.ObservedAt.IsZero() || observation.ObservedAt.After(now) || !observation.ExpiresAt.After(now) || !observation.ExpiresAt.After(observation.ObservedAt) || observation.ExpiresAt.Sub(observation.ObservedAt) > 15*time.Minute {
			return suppliers.ErrEvidence
		}
		delete(candidates, observation.CandidateID)
	}
	return nil
}
