package suppliers

import "time"

// RoutingPublicationEvidence is immutable, input-free price/availability
// evidence for the exact reviewed candidate set at its common display quantity.
// It never replaces the approved mappings or grants purchase authority.
type RoutingPublicationEvidence struct {
	Quantity     Decimal       `json:"quantity"`
	ObservedAt   time.Time     `json:"observed_at"`
	Observations []Observation `json:"observations"`
}

// PublicationComparison validates evidence at its recorded observation time.
// Historical reference prices do not expire; checkout obtains fresh evidence.
// Removing only Pricing avoids recursion through RoutingQuantity validation.
func PublicationComparison(value RoutingDefinition) (Comparison, error) {
	evidence := value.Pricing
	value.Pricing = nil
	quantity, err := RoutingQuantity(value)
	if err != nil || evidence == nil || evidence.ObservedAt.IsZero() || !Equal(quantity.Min, evidence.Quantity) || len(evidence.Observations) != len(value.Candidates) {
		return Comparison{}, ErrEvidence
	}
	candidates := make(map[string]RoutingCandidate, len(value.Candidates))
	for _, candidate := range value.Candidates {
		candidates[candidate.LinkID] = candidate
	}
	for _, observation := range evidence.Observations {
		candidate, ok := candidates[observation.CandidateID]
		if !ok || observation.Revision != candidate.Revision || observation.Preference != candidate.Preference || !Equal(observation.Quantity, evidence.Quantity) || observation.ObservedAt.IsZero() || observation.ObservedAt.After(evidence.ObservedAt) || !observation.ExpiresAt.After(evidence.ObservedAt) || !observation.ExpiresAt.After(observation.ObservedAt) || observation.ExpiresAt.Sub(observation.ObservedAt) > 15*time.Minute {
			return Comparison{}, ErrEvidence
		}
		if observation.State != ObservationAvailable && observation.TotalCost != "" {
			return Comparison{}, ErrEvidence
		}
		delete(candidates, observation.CandidateID)
	}
	return CompareOffers(evidence.Observations, evidence.ObservedAt)
}
