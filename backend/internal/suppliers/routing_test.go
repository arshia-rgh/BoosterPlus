package suppliers

import (
	"errors"
	"testing"
	"time"
)

func routingEvidence() ([]Observation, time.Time) {
	now := time.Date(2026, 10, 26, 10, 0, 0, 0, time.UTC)
	return []Observation{
		{CandidateID: "nexus-offer", Revision: 1, State: ObservationAvailable, TotalCost: "2.00", Quantity: "1", ObservedAt: now.Add(-time.Second), ExpiresAt: now.Add(time.Minute)},
		{CandidateID: "fazer-offer", Revision: 3, State: ObservationAvailable, TotalCost: "1.80", Quantity: "1", ObservedAt: now.Add(-time.Second), ExpiresAt: now.Add(time.Minute)},
	}, now
}

func TestRoutingUsesHighestCostForRetailAndLowestForProcurement(t *testing.T) {
	quotes, now := routingEvidence()
	price, basis, err := RetailForOffers(quotes, 1500, "", now)
	if err != nil || price != "230" || basis != "2.00" {
		t.Fatal("retail did not use maximum cost", price, basis, err)
	}
	choice, err := CheapestWithinCeiling(quotes, "2.00", now)
	if err != nil || choice.CandidateID != "fazer-offer" {
		t.Fatal("wrong procurement source", err)
	}
	price, _, err = RetailForOffers(quotes, 1500, "250", now)
	if err != nil || price != "250" {
		t.Fatal("manual override lost", err)
	}
	if _, _, err = RetailForOffers(quotes, 1500, "199", now); !errors.Is(err, ErrInvalid) {
		t.Fatal("accepted override below retained candidate cost")
	}
}

func TestRoutingEligibilityAndFreshnessDoNotInventAnAvailableSource(t *testing.T) {
	for _, state := range []ObservationState{ObservationUnavailable, ObservationUnknown, ObservationReview, ObservationPaused} {
		t.Run(string(state), func(t *testing.T) {
			quotes, now := routingEvidence()
			quotes[1].State = state
			quotes[1].TotalCost = ""
			choice, err := CheapestWithinCeiling(quotes, "2", now)
			if err != nil || choice.CandidateID != "nexus-offer" {
				t.Fatal("ineligible source chosen", err)
			}
			quotes[0].State = ObservationUnavailable
			comparison, err := CompareOffers(quotes, now)
			if !errors.Is(err, ErrNoEligibleOffer) || len(comparison.Excluded) != 2 {
				t.Fatal("fabricated available source", err)
			}
		})
	}
	quotes, now := routingEvidence()
	quotes[1].ExpiresAt = now
	choice, err := CheapestWithinCeiling(quotes, "2", now)
	if err != nil || choice.CandidateID != "nexus-offer" {
		t.Fatal("expired quote used", err)
	}
	if _, err = CheapestWithinCeiling(quotes, "1.99", now); !errors.Is(err, ErrNoEligibleOffer) {
		t.Fatal("exceeded immutable ceiling")
	}
}

func TestRoutingTiesAndSingleProviderAreDeterministic(t *testing.T) {
	quotes, now := routingEvidence()
	quotes[1].TotalCost = "2.0"
	quotes[0].Preference = 1
	for _, input := range [][]Observation{quotes, {quotes[1], quotes[0]}} {
		choice, err := CheapestWithinCeiling(input, "2", now)
		if err != nil || choice.CandidateID != "fazer-offer" {
			t.Fatal("unstable tie", err)
		}
	}
	choice, err := CheapestWithinCeiling(quotes[:1], "2", now)
	if err != nil || choice.CandidateID != "nexus-offer" {
		t.Fatal("single provider failed", err)
	}
}

func TestRoutingRejectsAmbiguousComparisonEvidence(t *testing.T) {
	for _, mutate := range []func([]Observation){
		func(q []Observation) { q[1].CandidateID = q[0].CandidateID },
		func(q []Observation) { q[0].TotalCost = "0" },
		func(q []Observation) { q[0].TotalCost = "NaN" },
		func(q []Observation) { q[0].State = "invented" },
		func(q []Observation) { q[0].Revision = 0 },
		func(q []Observation) { q[0].Quantity = "2" },
		func(q []Observation) { q[0].Quantity = "" },
		func(q []Observation) { q[0].ObservedAt = q[0].ExpiresAt },
		func(q []Observation) { q[0].ExpiresAt = q[0].ObservedAt.Add(time.Hour) },
	} {
		quotes, now := routingEvidence()
		mutate(quotes)
		if _, err := CompareOffers(quotes, now); err == nil {
			t.Fatal("accepted malformed routing evidence")
		}
	}
}

func TestFinalSelectedPriceCheckNeverSpendsMoreThanKnownLimits(t *testing.T) {
	quotes, now := routingEvidence()
	selected := quotes[1]
	for _, row := range []struct {
		name, ceiling, paid string
		cost                Decimal
		want                error
	}{
		{"within limits", "2.00", "230", "1.80", nil},
		{"at both limits", "2.30", "230", "2.30", nil},
		{"above procurement limit", "2.00", "230", "2.01", ErrNoEligibleOffer},
		{"above customer total", "3.00", "230", "2.31", ErrNoEligibleOffer},
		{"fraction above customer total", "3.00", "230", "2.300000000000000001", ErrNoEligibleOffer},
		{"missing customer total", "3.00", "", "1.80", ErrInvalid},
		{"zero customer total", "3.00", "0", "1.80", ErrInvalid},
	} {
		t.Run(row.name, func(t *testing.T) {
			value := selected
			value.TotalCost = row.cost
			err := CheckSelectedOffer(value, selected.CandidateID, selected.Revision, "1", Decimal(row.ceiling), row.paid, now)
			if !errors.Is(err, row.want) {
				t.Fatal("wrong final price decision", err)
			}
		})
	}
	if err := CheckSelectedOffer(quotes[0], selected.CandidateID, selected.Revision, "1", "3", "230", now); !errors.Is(err, ErrEvidence) {
		t.Fatal("replaced selected supplier", err)
	}
	if err := CheckSelectedOffer(selected, selected.CandidateID, selected.Revision+1, "1", "3", "230", now); !errors.Is(err, ErrEvidence) {
		t.Fatal("replaced accepted mapping", err)
	}
	if err := CheckSelectedOffer(selected, selected.CandidateID, selected.Revision, "2", "3", "230", now); !errors.Is(err, ErrEvidence) {
		t.Fatal("accepted wrong order quantity", err)
	}
	if err := CheckSelectedOffer(selected, selected.CandidateID, selected.Revision, "1.0", "3", "230", now); err != nil {
		t.Fatal("rejected equivalent quantity", err)
	}
	selected.ExpiresAt = now
	if err := CheckSelectedOffer(selected, selected.CandidateID, selected.Revision, "1", "3", "230", now); !errors.Is(err, ErrNoEligibleOffer) {
		t.Fatal("used stale final quote", err)
	}
}
