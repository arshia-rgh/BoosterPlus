package discounts

import (
	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// RoutingSupplierFloor uses the reviewed publication's highest known eligible
// imported cost at its common display quantity. It is deliberately conservative
// when a source is paused later: a fresh quote recalculates its exact floor,
// whereas a public card cannot safely guess a lower cost without that read.
func RoutingSupplierFloor(binding *ent.SupplierRoutingBinding) Floor {
	unreadable := Floor{Supplier: true, Unreadable: true}
	if binding == nil || binding.Data == nil || binding.ReleaseID == nil || *binding.ReleaseID != binding.ID {
		return unreadable
	}
	quantity, err := suppliers.RoutingQuantity(*binding.Data)
	if err != nil {
		return unreadable
	}
	if binding.Data.Pricing != nil {
		comparison, e := suppliers.PublicationComparison(*binding.Data)
		if e != nil {
			return unreadable
		}
		cents, ok := CostCents(comparison.HighestCost)
		if !ok {
			return unreadable
		}
		return Floor{Supplier: true, Minor: cents}
	}
	var highest int64
	for _, candidate := range binding.Data.Candidates {
		offer := routingFloorOffer(candidate)
		if !offer.Available {
			continue
		}
		total, e := suppliers.Total(offer.Cost, quantity.Min)
		if e != nil {
			return unreadable
		}
		cents, ok := CostCents(total)
		if !ok {
			return unreadable
		}
		highest = max(highest, cents)
	}
	if highest == 0 {
		return unreadable
	}
	return Floor{Supplier: true, Minor: highest}
}

func routingFloorOffer(candidate suppliers.RoutingCandidate) suppliers.Offer {
	for _, offer := range candidate.Mapping.Binding.Product.Offers {
		if offer.ID == candidate.Mapping.Binding.OfferID {
			return offer
		}
	}
	return suppliers.Offer{} // suppliers.RoutingQuantity validates all candidates.
}
