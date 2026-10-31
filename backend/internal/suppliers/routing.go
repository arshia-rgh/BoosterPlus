package suppliers

import (
	"errors"
	"math/big"
	"time"
)

// ObservationState separates an unusable quote from a confirmed unavailable item.
type ObservationState string

// Fresh availability and reviewed conditions, never a supplier funding balance,
// determine which offers participate in a product comparison.
const (
	ObservationAvailable   ObservationState = "available"
	ObservationUnavailable ObservationState = "unavailable"
	ObservationUnknown     ObservationState = "unknown"
	ObservationReview      ObservationState = "needs_review"
	ObservationPaused      ObservationState = "paused"
)

// ErrNoEligibleOffer requires a hold/reconciliation; it is not proof of a failed
// supplier purchase and must never authorize a replacement for a selected route.
var ErrNoEligibleOffer = errors.New("no fresh eligible supplier offer")

// Observation refers to a server-owned, immutable reviewed candidate mapping.
// TotalCost already includes the exact requested quantity. Recipient inputs and
// provider-specific identities remain in that mapping, not a customer request.
type Observation struct {
	CandidateID string           `json:"candidate_id"`
	Revision    int              `json:"revision"`
	State       ObservationState `json:"state"`
	TotalCost   Decimal          `json:"total_cost,omitempty"`
	Quantity    Decimal          `json:"quantity"`
	ObservedAt  time.Time        `json:"observed_at"`
	ExpiresAt   time.Time        `json:"expires_at"`
	Preference  int              `json:"preference"`
	// Temporary marks an unknown state caused by a failed read (network,
	// rate limit or provider outage), not by an invalid answer. It is only
	// used in memory by background checks and is never stored as evidence.
	Temporary bool `json:"-"`
}

// Comparison is read-only evidence. It does not persist a selection, establish
// payment or authorize a POST; the transaction layer must do those separately.
type Comparison struct {
	Lowest      Observation
	HighestCost Decimal
	Eligible    []Observation
	Excluded    []Observation
}

// CompareOffers selects the cheapest fresh eligible candidate deterministically
// and records the highest cost for retail pricing. Invoke before write-once route
// selection only; retries/reconciliation must use the already selected supplier.
func CompareOffers(observations []Observation, now time.Time) (Comparison, error) {
	result := Comparison{Eligible: []Observation{}, Excluded: []Observation{}}
	if now.IsZero() || len(observations) == 0 || len(observations) > 16 {
		return result, ErrInvalid
	}
	seen := map[string]bool{}
	var low, high *big.Rat
	var quantity *big.Rat
	for _, value := range observations {
		if !sourceID(value.CandidateID) || seen[value.CandidateID] || value.Revision < 1 || value.Preference < 0 || value.Preference > 1000 {
			return Comparison{}, ErrInvalid
		}
		units, unitsErr := value.Quantity.Rational()
		if unitsErr != nil || units.Sign() <= 0 || quantity != nil && quantity.Cmp(units) != 0 {
			return Comparison{}, ErrEvidence
		}
		quantity = units
		seen[value.CandidateID] = true
		switch value.State {
		case ObservationUnavailable, ObservationUnknown, ObservationReview, ObservationPaused:
			result.Excluded = append(result.Excluded, value)
			continue
		case ObservationAvailable:
		default:
			return Comparison{}, ErrInvalid
		}
		cost, err := value.TotalCost.Rational()
		if err != nil || cost.Sign() <= 0 || value.ObservedAt.IsZero() || value.ObservedAt.After(now) || !value.ExpiresAt.After(value.ObservedAt) || value.ExpiresAt.Sub(value.ObservedAt) > 15*time.Minute {
			return Comparison{}, ErrEvidence
		}
		if !value.ExpiresAt.After(now) {
			result.Excluded = append(result.Excluded, value)
			continue
		}
		result.Eligible = append(result.Eligible, value)
		if low == nil || cost.Cmp(low) < 0 || cost.Cmp(low) == 0 && preferred(value, result.Lowest) {
			low = cost
			result.Lowest = value
		}
		if high == nil || cost.Cmp(high) > 0 {
			high = cost
			result.HighestCost = value.TotalCost
		}
	}
	if len(result.Eligible) == 0 {
		return result, ErrNoEligibleOffer
	}
	return result, nil
}

func preferred(a, b Observation) bool {
	return a.Preference < b.Preference || a.Preference == b.Preference && a.CandidateID < b.CandidateID
}

// CheapestWithinCeiling uses the accepted maximum procurement cost. A result
// must be persisted once before dispatch. This helper has no purchase/fallback
// operation and cannot clear or replace an existing selected purchase.
func CheapestWithinCeiling(observations []Observation, ceiling Decimal, now time.Time) (Observation, error) {
	limit, err := ceiling.Rational()
	if err != nil || limit.Sign() <= 0 {
		return Observation{}, ErrInvalid
	}
	comparison, err := CompareOffers(observations, now)
	if err != nil {
		return Observation{}, err
	}
	cost, err := comparison.Lowest.TotalCost.Rational()
	if err != nil || cost.Cmp(limit) > 0 {
		return Observation{}, ErrNoEligibleOffer
	}
	return comparison.Lowest, nil
}

// CheckSelectedOffer is the final local price check for an already persisted
// route. It cannot choose another supplier. Both the accepted procurement limit
// and the customer's immutable payable total bound this fresh quoted cost.
// It does not establish payment or atomically cap a supplier's later POST charge;
// providers without a binding price cap retain a separately accepted price race.
func CheckSelectedOffer(value Observation, candidateID string, revision int, quantity, ceiling Decimal, customerAmountMinor string, now time.Time) error {
	if value.CandidateID != candidateID || value.Revision != revision || !Equal(value.Quantity, quantity) {
		return ErrEvidence
	}
	if !minorPattern.MatchString(customerAmountMinor) {
		return ErrInvalid
	}
	cents, ok := new(big.Int).SetString(customerAmountMinor, 10)
	if !ok {
		return ErrInvalid
	}
	selected, err := CheapestWithinCeiling([]Observation{value}, ceiling, now)
	if err != nil {
		return err
	}
	cost, err := selected.TotalCost.Rational()
	if err != nil || cost.Cmp(new(big.Rat).SetFrac(cents, big.NewInt(100))) > 0 {
		return ErrNoEligibleOffer
	}
	return nil
}

// RetailForOffers applies markup to the highest fresh eligible total, never the
// cheapest one. OverrideMinor is a total USD-cent override for this quantity.
// Publication and discounts retain positive totals and the actual supplier cost floor.
func RetailForOffers(observations []Observation, markupBPS int, overrideMinor string, now time.Time) (string, Decimal, error) {
	comparison, err := CompareOffers(observations, now)
	if err != nil {
		return "", "", err
	}
	price, err := Price(comparison.HighestCost, "1", markupBPS, overrideMinor)
	if err != nil {
		return "", "", err
	}
	cents, ok := new(big.Int).SetString(price, 10)
	cost, costErr := comparison.HighestCost.Rational()
	if !ok || costErr != nil || new(big.Rat).SetFrac(cents, big.NewInt(100)).Cmp(cost) < 0 {
		return "", "", ErrInvalid
	}
	return price, comparison.HighestCost, nil
}
