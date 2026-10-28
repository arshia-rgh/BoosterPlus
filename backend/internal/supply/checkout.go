package supply

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// FreshQuote refreshes one immutable publication through its original merchant.
// It cannot create a supplier order or change the customer's accepted amount.
func (s *Purchaser) FreshQuote(ctx context.Context, binding *suppliers.ListingBinding, quantity suppliers.Decimal) (suppliers.Quote, error) {
	if binding == nil || (binding.Connection != suppliers.NexusSandbox && binding.Connection != suppliers.NexusProduction && binding.Connection != suppliers.FazerProduction) {
		return suppliers.Quote{}, ErrInvalid
	}
	provider := s.quoters[binding.Connection]
	if provider == nil || provider.MerchantID() != binding.MerchantID {
		return suppliers.Quote{}, ErrUnavailable
	}
	return provider.QuoteOffer(ctx, binding.Product, binding.OfferID, quantity)
}

// MerchantConfigured is read-only; it is not permission to spend.
func (s *Purchaser) MerchantConfigured(connection suppliers.Connection, merchant string) bool {
	provider := s.quoters[connection]
	return provider != nil && suppliers.ValidMerchantIdentity(connection, merchant) && provider.MerchantID() == merchant
}

// CanPurchase reflects the process kill switch, independently of staff settings.
func (s *Purchaser) CanPurchase(connection suppliers.Connection, merchant string) bool {
	if connection == suppliers.FazerProduction {
		return s.enabled && s.fazerEnabled && s.fazer != nil && s.MerchantConfigured(connection, merchant)
	}
	return s.enabled && s.providers[connection] != nil && (connection == suppliers.NexusSandbox || connection == suppliers.NexusProduction) && s.MerchantConfigured(connection, merchant)
}

// AddNativeFazer attaches the reviewed native adapter. Runtime and saved owner
// controls remain separate. Merely importing a catalog cannot enable spending.
func (s *Purchaser) AddNativeFazer(provider NativeFazerProvider, enabled bool) error {
	if provider == nil || provider.Connection() != suppliers.FazerProduction || !suppliers.ValidMerchantIdentity(suppliers.FazerProduction, provider.MerchantID()) || s.fazer != nil || s.providers[suppliers.FazerProduction] != nil {
		return ErrInvalid
	}
	if existing := s.quoters[suppliers.FazerProduction]; existing != nil && existing.MerchantID() != provider.MerchantID() {
		return ErrConflict
	}
	if s.quoters == nil {
		s.quoters = map[suppliers.Connection]QuoteProvider{}
	}
	s.fazer, s.fazerEnabled = provider, enabled
	s.quoters[suppliers.FazerProduction] = provider
	return nil
}

// ConfiguredMerchant exposes only the non-secret identity for scoped SQL reads.
func (s *Purchaser) ConfiguredMerchant(connection suppliers.Connection) string {
	if provider := s.quoters[connection]; provider != nil {
		return provider.MerchantID()
	}
	return ""
}

// AddReadOnlyQuotes registers an explicitly configured catalog reader. It cannot
// replace an existing merchant or grant order-creation/webhook capability.
func (s *Purchaser) AddReadOnlyQuotes(provider QuoteProvider) error {
	if provider == nil || provider.Connection() != suppliers.FazerProduction || !suppliers.ValidMerchantIdentity(provider.Connection(), provider.MerchantID()) || s.quoters[provider.Connection()] != nil || s.providers[provider.Connection()] != nil {
		return ErrInvalid
	}
	if s.quoters == nil {
		s.quoters = map[suppliers.Connection]QuoteProvider{}
	}
	s.quoters[provider.Connection()] = provider
	return nil
}
