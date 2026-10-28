package suppliers

import (
	"errors"
	"testing"
	"time"
)

func TestRoutingPublicationEvidenceExactImmutableBinding(t *testing.T) {
	value, _ := mappingFixture()
	now := time.Date(2026, time.October, 26, 12, 0, 0, 0, time.UTC)
	candidate := value.Candidates[0]
	value.Pricing = &RoutingPublicationEvidence{Quantity: "1", ObservedAt: now, Observations: []Observation{{CandidateID: candidate.LinkID, Revision: candidate.Revision, Preference: candidate.Preference, Quantity: "1", State: ObservationAvailable, TotalCost: "2.015", ObservedAt: now.Add(-time.Second), ExpiresAt: now.Add(time.Minute)}}}
	comparison, err := PublicationComparison(value)
	if err != nil || comparison.HighestCost != "2.015" || ValidateRoutingDefinition(value) != nil {
		t.Fatal("fresh evidence rejected", err)
	}
	for _, test := range []struct {
		name   string
		change func(*RoutingDefinition)
	}{
		{"wrong quantity", func(v *RoutingDefinition) { v.Pricing.Quantity = "2" }},
		{"foreign candidate", func(v *RoutingDefinition) { v.Pricing.Observations[0].CandidateID = "other" }},
		{"revision", func(v *RoutingDefinition) { v.Pricing.Observations[0].Revision++ }},
		{"preference", func(v *RoutingDefinition) { v.Pricing.Observations[0].Preference++ }},
		{"future read", func(v *RoutingDefinition) { v.Pricing.Observations[0].ObservedAt = now.Add(time.Second) }},
		{"expired at publication", func(v *RoutingDefinition) { v.Pricing.Observations[0].ExpiresAt = now }},
		{"missing candidate", func(v *RoutingDefinition) { v.Pricing.Observations = nil }},
		{"duplicate candidate", func(v *RoutingDefinition) {
			v.Pricing.Observations = append(v.Pricing.Observations, v.Pricing.Observations[0])
		}},
		{"excluded cost", func(v *RoutingDefinition) { v.Pricing.Observations[0].State = ObservationPaused }},
	} {
		t.Run(test.name, func(t *testing.T) {
			altered := cloneMapping(t, value)
			test.change(&altered)
			if ValidateRoutingDefinition(altered) == nil {
				t.Fatal("invalid publication evidence accepted")
			}
		})
	}
	value.Pricing.Observations[0].State, value.Pricing.Observations[0].TotalCost = ObservationUnavailable, ""
	if _, err = PublicationComparison(value); !errors.Is(err, ErrNoEligibleOffer) || ValidateRoutingDefinition(value) != nil {
		t.Fatal("complete no-offer evidence must be representable without a price", err)
	}
}
