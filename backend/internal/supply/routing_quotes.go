package supply

import (
	"context"
	"errors"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// ObserveOffers refreshes exact reviewed candidates without choosing or buying.
// This private result cannot grant payment, publication or dispatch authority.
// Pauses and current link authority must be checked by the transaction caller.
func (s *Purchaser) ObserveOffers(ctx context.Context, definition suppliers.RoutingDefinition, quantity suppliers.Decimal) ([]suppliers.Observation, error) {
	return s.observeOffers(ctx, definition, quantity, nil)
}

// ObserveEligibleOffers never contacts a paused candidate. Eligibility comes
// from the caller's current authority transaction, and must be rechecked after
// these reads. A disabled integration cannot delay an enabled source's quote.
func (s *Purchaser) ObserveEligibleOffers(ctx context.Context, definition suppliers.RoutingDefinition, quantity suppliers.Decimal, eligible []bool) ([]suppliers.Observation, error) {
	if len(eligible) != len(definition.Candidates) || len(eligible) == 0 {
		return nil, ErrInvalid
	}
	return s.observeOffers(ctx, definition, quantity, eligible)
}

func (s *Purchaser) observeOffers(ctx context.Context, definition suppliers.RoutingDefinition, quantity suppliers.Decimal, eligible []bool) ([]suppliers.Observation, error) {
	if suppliers.ValidateRoutingDefinition(definition) != nil {
		return nil, ErrInvalid
	}
	if amount, err := quantity.Rational(); err != nil || amount.Sign() <= 0 {
		return nil, ErrInvalid
	}
	ctx, cancel := context.WithTimeout(ctx, 2*time.Minute)
	defer cancel()
	observations := make([]suppliers.Observation, 0, len(definition.Candidates))
	for i, candidate := range definition.Candidates {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		binding := candidate.Mapping.Binding
		if eligible != nil && !eligible[i] {
			now := s.now()
			observations = append(observations, suppliers.Observation{CandidateID: candidate.LinkID, Revision: candidate.Revision, Preference: candidate.Preference, Quantity: quantity, ObservedAt: now, ExpiresAt: now.Add(time.Minute), State: suppliers.ObservationPaused})
			continue
		}
		quote, err := s.FreshQuote(ctx, &binding, quantity)
		now := s.now()
		value := suppliers.Observation{CandidateID: candidate.LinkID, Revision: candidate.Revision, Preference: candidate.Preference, Quantity: quantity, ObservedAt: now, ExpiresAt: now.Add(time.Minute), State: suppliers.ObservationUnknown}
		switch {
		case err == nil:
			if validFreshQuote(quote, binding, quantity) {
				value.State = suppliers.ObservationAvailable
				value.TotalCost = quote.TotalCost
			}
		case errors.Is(err, suppliers.ErrChanged) || errors.Is(err, suppliers.ErrInvalid) || errors.Is(err, suppliers.ErrEvidence) || errors.Is(err, fazercards.ErrEvidence) || errors.Is(err, fazercards.ErrInvalid):
			value.State = suppliers.ObservationReview
		case errors.Is(err, suppliers.ErrUnavailable) && quote.Connection == binding.Connection && quote.MerchantID == binding.MerchantID && quote.Product.ID == binding.Product.ID && quote.Offer.ID == binding.OfferID:
			value.State = suppliers.ObservationUnavailable
		case temporaryReadFailure(err):
			value.Temporary = true
		}
		observations = append(observations, value)
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	return observations, nil
}

func validFreshQuote(quote suppliers.Quote, binding suppliers.ListingBinding, quantity suppliers.Decimal) bool {
	want, e1 := quantity.Rational()
	actual, e2 := quote.Quantity.Rational()
	cost, e3 := quote.TotalCost.Rational()
	return e1 == nil && e2 == nil && e3 == nil && want.Cmp(actual) == 0 && cost.Sign() > 0 && quote.Connection == binding.Connection && quote.MerchantID == binding.MerchantID && quote.Product.ID == binding.Product.ID && quote.Offer.ID == binding.OfferID && quote.Offer.Available && len(quote.Product.ReviewIssues) == 0 && len(quote.Offer.ReviewIssues) == 0 && suppliers.ValidateQuantity(quote.Offer.Quantity, quantity) == nil
}

// temporaryReadFailure recognizes a read that failed for a passing reason:
// network or provider outage, rate limit or timeout. Rejected credentials,
// removed categories, invalid answers and configuration problems are not
// temporary and keep the ordinary unknown state.
func temporaryReadFailure(err error) bool {
	return errors.Is(err, fazercards.ErrRateLimited) || errors.Is(err, fazercards.ErrUnavailable) || errors.Is(err, context.DeadlineExceeded)
}
