package supply

import (
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestRoutingChoiceRequiresOneFreshCompleteComparison(t *testing.T) {
	now := time.Date(2026, time.October, 26, 10, 0, 0, 0, time.UTC)
	candidates := []suppliers.RoutingCandidate{{LinkID: "a", Revision: 1, Preference: 0}, {LinkID: "b", Revision: 2, Preference: 1}}
	snapshot := suppliers.RoutingSnapshot{Candidates: candidates, Quantity: "1", MaximumCost: "5", AmountMinor: "600"}
	original := []suppliers.Observation{
		{CandidateID: "a", Revision: 1, Preference: 0, State: suppliers.ObservationAvailable, Quantity: "1", TotalCost: "2", ObservedAt: now.Add(-30 * time.Second), ExpiresAt: now.Add(30 * time.Second)},
		{CandidateID: "b", Revision: 2, Preference: 1, State: suppliers.ObservationAvailable, Quantity: "1", TotalCost: "4", ObservedAt: now, ExpiresAt: now.Add(time.Minute)},
	}
	for _, test := range []struct {
		name     string
		mutate   func([]suppliers.Observation)
		accepted bool
	}{
		{"cheapest", func(_ []suppliers.Observation) {}, true},
		{"expired cheaper", func(v []suppliers.Observation) { v[0].ExpiresAt = now }, false},
		{"stale unavailable", func(v []suppliers.Observation) { v[0].State = suppliers.ObservationUnavailable; v[0].ExpiresAt = now }, false},
		{"future timestamp", func(v []suppliers.Observation) { v[0].ObservedAt = now.Add(time.Second) }, false},
		{"unknown", func(v []suppliers.Observation) { v[0].State = suppliers.ObservationUnknown }, false},
		{"changed requirements", func(v []suppliers.Observation) { v[0].State = suppliers.ObservationReview }, false},
		{"unbounded freshness", func(v []suppliers.Observation) { v[0].ExpiresAt = now.Add(time.Hour) }, false},
		{"wrong revision", func(v []suppliers.Observation) { v[0].Revision++ }, false},
		{"wrong preference", func(v []suppliers.Observation) { v[0].Preference++ }, false},
		{"known unavailable", func(v []suppliers.Observation) { v[0].State = suppliers.ObservationUnavailable }, true},
		{"paused", func(v []suppliers.Observation) { v[0].State = suppliers.ObservationPaused }, true},
		{"all over limit", func(v []suppliers.Observation) { v[0].TotalCost = "6"; v[1].TotalCost = "7" }, false},
	} {
		t.Run(test.name, func(t *testing.T) {
			observations := append([]suppliers.Observation{}, original...)
			test.mutate(observations)
			chosen, err := routingChoice(snapshot, observations, now)
			if (err == nil) != test.accepted {
				t.Fatal("unexpected comparison outcome", err)
			}
			if err == nil && chosen.TotalCost != "2" && chosen.TotalCost != "4" {
				t.Fatal("wrong cost", chosen.TotalCost)
			}
		})
	}
}
