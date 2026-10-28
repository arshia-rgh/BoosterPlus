package shop

import (
	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// publishedSource is resolved only from the immutable current publication.
// Editing a future draft's sourcing mode cannot reinterpret an existing offer.
type publishedSource struct {
	legacy *ent.SupplierBinding
	shared *ent.SupplierRoutingBinding
}

func sourceForRelease(row *ent.ShopProduct, release *ent.ShopProductRelease, value Definition, legacy *ent.SupplierBinding, shared *ent.SupplierRoutingBinding) (publishedSource, error) {
	if release == nil || release.ID != row.CurrentRelease || release.ProductID != row.ID || legacy != nil && shared != nil {
		return publishedSource{}, ErrConflict
	}
	if value.Supplier == nil {
		if legacy != nil || shared != nil {
			return publishedSource{}, ErrConflict
		}
		return publishedSource{}, nil
	}
	if legacy != nil {
		if legacy.ID != release.ID || legacy.ShopProductID != row.ID || legacy.ReleaseID == nil || *legacy.ReleaseID != release.ID || legacy.Data == nil || !supplierMatches(value, legacy.Data) {
			return publishedSource{}, ErrConflict
		}
		return publishedSource{legacy: legacy}, nil
	}
	if shared == nil || shared.ID != release.ID || shared.ShopProductID != row.ID || shared.ReleaseID == nil || *shared.ReleaseID != release.ID || shared.Data == nil || shared.Data.Identity.GameID != row.GameID || !RoutingPublicMatches(value, *shared.Data) || len(value.Variants) != 1 || !value.Variants[0].Enabled || value.Variants[0].Currency != "USD" || value.Variants[0].MinQuantity != 1 || value.Variants[0].MaxQuantity != 1 {
		return publishedSource{}, ErrConflict
	}
	return publishedSource{shared: shared}, nil
}

func (s *Store) sourceVisible(source publishedSource) bool {
	if source.legacy == nil && source.shared == nil {
		return true
	}
	if s.supplier == nil {
		return false
	}
	if source.legacy != nil {
		binding := source.legacy.Data
		return s.supplier.MerchantConfigured(binding.Connection, binding.MerchantID)
	}
	for _, candidate := range source.shared.Data.Candidates {
		binding := candidate.Mapping.Binding
		if s.supplier.MerchantConfigured(binding.Connection, binding.MerchantID) {
			return true
		}
	}
	return false
}

func (s *Store) sourceAvailable(source publishedSource, connections map[string]*ent.SupplierConnection, review *ent.SupplierPriceReview, releaseID string) bool {
	if s.supplier == nil {
		return false
	}
	if source.legacy != nil {
		binding := source.legacy.Data
		return !automationBlocked(review, releaseID) && s.connectionPurchasable(binding, connections)
	}
	if source.shared != nil {
		if automationBlocked(review, releaseID) {
			return false
		}
		available := map[string]bool{}
		if source.shared.Data.Pricing != nil {
			comparison, err := suppliers.PublicationComparison(*source.shared.Data)
			if err != nil {
				return false
			}
			checked := source.shared.Data.Pricing.ObservedAt
			if review != nil && review.ReleaseID == releaseID && review.CheckedAt.After(checked) {
				checked = review.CheckedAt
			}
			if checked.After(s.now()) || s.now().Sub(checked) > 2*s.interval() {
				return false
			}
			for _, observation := range comparison.Eligible {
				available[observation.CandidateID] = true
			}
		}
		for _, candidate := range source.shared.Data.Candidates {
			if (source.shared.Data.Pricing == nil && routingDefinitionOffer(candidate).Available || available[candidate.LinkID]) && s.connectionPurchasable(&candidate.Mapping.Binding, connections) {
				return true
			}
		}
	}
	return false
}

func (s *Store) connectionPurchasable(binding *suppliers.ListingBinding, connections map[string]*ent.SupplierConnection) bool {
	connection := connections[string(binding.Connection)]
	return connection != nil && connection.PurchasesEnabled && connection.MerchantID == binding.MerchantID && s.supplier.CanPurchase(binding.Connection, binding.MerchantID)
}
