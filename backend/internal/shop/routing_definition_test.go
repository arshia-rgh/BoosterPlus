package shop

import (
	"encoding/json"
	"errors"
	"fmt"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func routingDefinitionFixture() suppliers.RoutingDefinition {
	identity := suppliers.ProductIdentity{GameID: "6faf485a-eab8-4700-8c87-3e30bf003001", Edition: "MLBB", Benefit: "Diamonds", Units: "86", Region: "Global", Delivery: "id", Conditions: []string{"Reviewed exact benefit"}}
	fields := []suppliers.Field{{ID: "player", Label: "Player ID", Kind: "text", Required: true, Pattern: "^[0-9]+$"}}
	result := suppliers.RoutingDefinition{Identity: identity, Fields: fields, MarkupBPS: 1500}
	for i, connection := range []suppliers.Connection{suppliers.NexusProduction, suppliers.FazerProduction} {
		merchant := "123"
		if connection == suppliers.FazerProduction {
			merchant = strings.Repeat("a", 64)
		}
		offer := suppliers.Offer{ID: "private-offer", Available: true, Cost: "987.65", Fields: []suppliers.Field{{ID: "native-player", Label: "Native player", Kind: "text", Required: true}}, Quantity: suppliers.Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}}
		binding := suppliers.ListingBinding{Connection: connection, MerchantID: merchant, ImportID: "private-import", Product: suppliers.Product{ID: "private-product", Name: "Private provider title", Kind: "topup", Region: suppliers.Region{Countries: []string{"PRIVATE-COUNTRY"}}, Offers: []suppliers.Offer{offer}}, OfferID: offer.ID}
		result.Candidates = append(result.Candidates, suppliers.RoutingCandidate{LinkID: fmt.Sprintf("00000000-0000-4000-8000-%012d", i+1), Revision: i + 1, Preference: i, Mapping: suppliers.OfferMapping{Identity: identity, Binding: binding, Inputs: []suppliers.InputMapping{{FieldID: "player", ProviderFieldID: "native-player"}}}})
	}
	return result
}

func routingQuantities(value *suppliers.RoutingDefinition, rules ...suppliers.Quantity) {
	for i, quantity := range rules {
		value.Candidates[i].Mapping.Binding.Product.Offers[0].Quantity = quantity
	}
}

func TestRoutingPublicProjectionIsPrivateFreeAndDetached(t *testing.T) {
	value := routingDefinitionFixture()
	got, err := RoutingPublic(value)
	if err != nil || got.Method != "id" || !got.Region.Global || !reflect.DeepEqual(got.Region.Regions, []string{"Global"}) || got.Fields[0].ID != "player" || got.Fields[0].Pattern != "" || got.Testing {
		t.Fatal("incorrect reviewed public projection", got, err)
	}
	raw, err := json.Marshal(got)
	if err != nil {
		t.Fatal(err)
	}
	for _, forbidden := range []string{"private-", "987.65", "PRIVATE-COUNTRY", "Native player", "nexus", "fazercards", "merchant", "markup", "Reviewed exact benefit", "^[0-9]"} {
		if strings.Contains(string(raw), forbidden) {
			t.Fatalf("public projection leaked private value %q", forbidden)
		}
	}
	definition := Definition{Supplier: got}
	if !RoutingPublicMatches(definition, value) {
		t.Fatal("exact public requirements failed to match")
	}
	got.Fields[0].Label = "Changed public label"
	got.Region.Regions[0] = "Changed public region"
	if RoutingPublicMatches(definition, value) || value.Fields[0].Label != "Player ID" || value.Identity.Region != "Global" {
		t.Fatal("projection aliases private fields or exact matching ignored a change")
	}
	minimum, maximum, step := suppliers.Decimal("1"), suppliers.Decimal("10"), suppliers.Decimal("1")
	value.Fields = []suppliers.Field{{ID: "player", Label: "Player ID", Kind: "number", Required: true, Min: &minimum, Max: &maximum, Step: &step}}
	for i := range value.Candidates {
		value.Candidates[i].Mapping.Binding.Product.Offers[0].Fields[0].Kind = "number"
	}
	got, err = RoutingPublic(value)
	if err != nil {
		t.Fatal(err)
	}
	*got.Fields[0].Min, *got.Fields[0].Max, *got.Fields[0].Step = "2", "20", "2"
	if minimum != "1" || maximum != "10" || step != "1" {
		t.Fatal("numeric field pointers alias the immutable definition")
	}
	value.Fields = []suppliers.Field{{ID: "player", Label: "Selection", Kind: "select", Options: []suppliers.Option{{ID: "option", Label: "Reviewed option"}}}}
	for i := range value.Candidates {
		value.Candidates[i].Mapping.Binding.Product.Offers[0].Fields[0] = suppliers.Field{ID: "native-player", Label: "Selection", Kind: "select", Options: []suppliers.Option{{ID: "option", Label: "Reviewed option"}}}
	}
	got, err = RoutingPublic(value)
	if err != nil {
		t.Fatal(err)
	}
	got.Fields[0].Options[0].Label = "Changed option"
	if value.Fields[0].Options[0].Label != "Reviewed option" {
		t.Fatal("select options alias the immutable definition")
	}
}

func TestRoutingPublicRejectsMixedEnvironmentAndUnsafeDelivery(t *testing.T) {
	for name, mutate := range map[string]func(*suppliers.RoutingDefinition){
		"mixed environment": func(value *suppliers.RoutingDefinition) {
			value.Candidates[0].Mapping.Binding.Connection = suppliers.NexusSandbox
		},
		"deferred platform": func(value *suppliers.RoutingDefinition) {
			value.Candidates[0].Mapping.Binding.Connection = suppliers.VendoriaProduction
		},
		"credential as ID": func(value *suppliers.RoutingDefinition) {
			value.Fields[0].Secret = true
			value.Candidates[0].Mapping.Binding.Product.Offers[0].Fields[0].Secret = true
		},
		"gift card as ID": func(value *suppliers.RoutingDefinition) {
			value.Candidates[0].Mapping.Binding.Product.Kind = "gift_card"
		},
		"transient field":    func(value *suppliers.RoutingDefinition) { value.Fields[0].Transient = true },
		"different identity": func(value *suppliers.RoutingDefinition) { value.Candidates[1].Mapping.Identity.Region = "Indonesia" },
	} {
		t.Run(name, func(t *testing.T) {
			value := routingDefinitionFixture()
			mutate(&value)
			if got, err := RoutingPublic(value); err == nil || got != nil {
				t.Fatal("unsafe public projection accepted")
			}
		})
	}
}

func TestRoutingQuantityIntersectsExactRangesAndSteps(t *testing.T) {
	one := suppliers.Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}
	rangeOf := func(minimum, maximum, step suppliers.Decimal) suppliers.Quantity {
		return suppliers.Quantity{Kind: "multiple", Min: minimum, Max: maximum, Step: step}
	}
	for _, test := range []struct {
		name        string
		left, right suppliers.Quantity
		want        suppliers.Quantity
	}{
		{"one with range", one, rangeOf("0.5", "4", "0.5"), one},
		{"integer common step", rangeOf("1", "20", "2"), rangeOf("2", "19", "3"), rangeOf("6", "18", "6")},
		{"fractional common step", rangeOf("0.1", "3.1", "0.2"), rangeOf("0.4", "2.9", "0.3"), rangeOf("0.6", "2.4", "0.6")},
		{"step is zero anchored", rangeOf("1", "5", "2"), rangeOf("0.5", "10", "0"), rangeOf("2", "4", "2")},
		{"fractional singleton", rangeOf("1.5", "1.5", "0.5"), rangeOf("1", "3", "0.3"), rangeOf("1.5", "1.5", "1.5")},
		{"unbounded fractional", rangeOf("0", "0", "0.25"), rangeOf("0.5", "0", "0.1"), rangeOf("0.5", "0", "0.5")},
		{"continuous intersection", rangeOf("0.125", "3.125", "0"), rangeOf("0.375", "0", "0"), rangeOf("0.375", "3.125", "0")},
		{"scientific exact", rangeOf("1e-3", "2e-2", "1e-3"), rangeOf("0.002", "0.021", "0.004"), rangeOf("0.004", "0.02", "0.004")},
	} {
		t.Run(test.name, func(t *testing.T) {
			value := routingDefinitionFixture()
			routingQuantities(&value, test.left, test.right)
			got, err := RoutingQuantity(value)
			if err != nil || got != test.want {
				t.Fatal("quantity intersection differs", got, test.want, err)
			}
			// Independently check a fractional grid against both original sets,
			// including rejected holes between valid common-step values.
			for i := 1; i <= 400; i++ {
				quantity := suppliers.Decimal(fmt.Sprintf("%d.%02d", i/100, i%100))
				want := suppliers.ValidateQuantity(test.left, quantity) == nil && suppliers.ValidateQuantity(test.right, quantity) == nil
				if (suppliers.ValidateQuantity(got, quantity) == nil) != want {
					t.Fatalf("intersection changed membership for %s", quantity)
				}
			}
		})
	}
}

func TestRoutingQuantityRejectsEmptyOrUnrepresentableIntersections(t *testing.T) {
	for name, rules := range map[string][]suppliers.Quantity{
		"empty bounds":          {{Kind: "multiple", Min: "1", Max: "2", Step: "0"}, {Kind: "multiple", Min: "3", Max: "4", Step: "0"}},
		"step holes":            {{Kind: "multiple", Min: "1", Max: "5", Step: "2"}, {Kind: "multiple", Min: "1", Max: "5", Step: "3"}},
		"one not accepted":      {{Kind: "one"}, {Kind: "multiple", Min: "0", Max: "2", Step: "0.3"}},
		"continuous no default": {{Kind: "multiple", Min: "0", Max: "2", Step: "0"}, {Kind: "multiple", Min: "0", Max: "3", Step: "0"}},
		"inverted bounds":       {{Kind: "multiple", Min: "5", Max: "1", Step: "1"}},
		"negative step":         {{Kind: "multiple", Min: "1", Max: "2", Step: "-1"}},
		"unknown kind":          {{Kind: "anything", Min: "1", Max: "2", Step: "1"}},
		"unrepresentable step":  {{Kind: "multiple", Min: "1", Max: "0", Step: "999999999989"}, {Kind: "multiple", Min: "1", Max: "0", Step: "999999999997"}},
		"subprecision boundary": {{Kind: "multiple", Min: "0.000000000000000001e-18", Max: "0.000000000000000002e-18", Step: "0"}, {Kind: "multiple", Min: "0.000000000000000001e-18", Max: "0.000000000000000002e-18", Step: "0"}},
	} {
		t.Run(name, func(t *testing.T) {
			value := routingDefinitionFixture()
			routingQuantities(&value, rules...)
			if _, err := RoutingQuantity(value); err == nil {
				t.Fatal("invalid intersection accepted")
			}
		})
	}
}

func routingObservations(value suppliers.RoutingDefinition, quantity suppliers.Decimal, now time.Time) []suppliers.Observation {
	result := make([]suppliers.Observation, 0, len(value.Candidates))
	for i, candidate := range value.Candidates {
		result = append(result, suppliers.Observation{CandidateID: candidate.LinkID, Revision: candidate.Revision, Preference: candidate.Preference, Quantity: quantity, State: suppliers.ObservationAvailable, TotalCost: suppliers.Decimal(fmt.Sprintf("%d.001", i+10)), ObservedAt: now.Add(-time.Second), ExpiresAt: now.Add(time.Minute)})
	}
	return result
}

func TestRoutingRetailUsesFreshHighestCostAndPrivateDiscountFloor(t *testing.T) {
	value := routingDefinitionFixture()
	now := time.Date(2026, time.October, 26, 12, 0, 0, 0, time.UTC)
	observations := routingObservations(value, "1", now)
	got, err := RoutingRetailPreview(value, observations, "1", now)
	if err != nil || got.AmountMinor != "1265" || got.HighestCost != "11.001" || got.DiscountFloorMinor != "1101" {
		t.Fatal("fresh highest price/ceiling was not used", got, err)
	}
	raw, err := json.Marshal(got)
	if err != nil || strings.Contains(string(raw), "11.001") || strings.Contains(string(raw), "1101") {
		t.Fatal("private cost/floor leaked in preview serialization", err)
	}
	snapshot := suppliers.RoutingSnapshot{Version: 1, Identity: value.Identity, Fields: value.Fields, Candidates: value.Candidates, Quantity: "1", MaximumCost: got.HighestCost, HighestCost: got.HighestCost, AmountMinor: got.AmountMinor, OriginalMinor: got.AmountMinor, CapturedAt: now, Observations: observations, MarkupBPS: value.MarkupBPS}
	if err = suppliers.ValidateRoutingSnapshot(snapshot); err != nil {
		t.Fatal("preview cannot form existing exact snapshot", err)
	}
	observations[1].State = suppliers.ObservationUnknown
	got, err = RoutingRetailPreview(value, observations, "1", now)
	if err != nil || got.AmountMinor != "1150" || got.HighestCost != "10.001" {
		t.Fatal("unconfirmed source price participated in retail", got, err)
	}
	observations[0].State = suppliers.ObservationUnavailable
	if _, err = RoutingRetailPreview(value, observations, "1", now); !errors.Is(err, suppliers.ErrNoEligibleOffer) {
		t.Fatal("all unavailable sources produced a price", err)
	}
}

func TestRoutingRetailPreservesFractionalOverrideAndMinimum(t *testing.T) {
	value := routingDefinitionFixture()
	rule := suppliers.Quantity{Kind: "multiple", Min: "0.5", Max: "10", Step: "0.5"}
	routingQuantities(&value, rule, rule)
	now := time.Date(2026, time.October, 26, 12, 0, 0, 0, time.UTC)
	observations := routingObservations(value, "1.5", now)
	value.OverrideMinor = "1000"
	got, err := RoutingRetailPreview(value, observations, "1.5", now)
	if err != nil || got.AmountMinor != "1500" || got.DiscountFloorMinor != "1101" {
		t.Fatal("unit override did not multiply exact fractional quantity", got, err)
	}
	value.OverrideMinor = "700"
	if _, err = RoutingRetailPreview(value, observations, "1.5", now); err == nil {
		t.Fatal("under-cost override accepted")
	}
	value.OverrideMinor = ""
	observations[0].TotalCost, observations[1].TotalCost = "0.10", "0.20"
	got, err = RoutingRetailPreview(value, observations, "1.5", now)
	var invalid *Invalid
	if !errors.As(err, &invalid) || got.DiscountFloorMinor != "100" || got.AmountMinor != "23" {
		t.Fatal("USD1 minimum was bypassed or silently changed", got, err)
	}
	if _, err = RoutingRetailPreview(value, observations, "0.75", now); err == nil {
		t.Fatal("quantity outside the common step was accepted")
	}
}

func TestRoutingRetailRejectsMissingStaleOrSubstitutedEvidence(t *testing.T) {
	now := time.Date(2026, time.October, 26, 12, 0, 0, 0, time.UTC)
	for name, mutate := range map[string]func([]suppliers.Observation) []suppliers.Observation{
		"missing source":   func(v []suppliers.Observation) []suppliers.Observation { return v[:1] },
		"extra source":     func(v []suppliers.Observation) []suppliers.Observation { return append(v, v[0]) },
		"duplicate":        func(v []suppliers.Observation) []suppliers.Observation { v[1] = v[0]; return v },
		"wrong source":     func(v []suppliers.Observation) []suppliers.Observation { v[0].CandidateID = "unreviewed"; return v },
		"wrong revision":   func(v []suppliers.Observation) []suppliers.Observation { v[0].Revision++; return v },
		"wrong preference": func(v []suppliers.Observation) []suppliers.Observation { v[0].Preference++; return v },
		"wrong quantity":   func(v []suppliers.Observation) []suppliers.Observation { v[0].Quantity = "2"; return v },
		"future": func(v []suppliers.Observation) []suppliers.Observation {
			v[0].ObservedAt = now.Add(time.Second)
			return v
		},
		"expired": func(v []suppliers.Observation) []suppliers.Observation { v[0].ExpiresAt = now; return v },
		"stale unknown": func(v []suppliers.Observation) []suppliers.Observation {
			v[0].State = suppliers.ObservationUnknown
			v[0].ExpiresAt = now
			return v
		},
		"unbounded lifetime": func(v []suppliers.Observation) []suppliers.Observation { v[0].ExpiresAt = now.Add(time.Hour); return v },
		"missing timestamp":  func(v []suppliers.Observation) []suppliers.Observation { v[0].ObservedAt = time.Time{}; return v },
		"invalid cost":       func(v []suppliers.Observation) []suppliers.Observation { v[0].TotalCost = "0"; return v },
	} {
		t.Run(name, func(t *testing.T) {
			value := routingDefinitionFixture()
			observations := mutate(routingObservations(value, "1", now))
			if _, err := RoutingRetailPreview(value, observations, "1", now); err == nil {
				t.Fatal("incomplete or substituted current evidence accepted")
			}
		})
	}
}
