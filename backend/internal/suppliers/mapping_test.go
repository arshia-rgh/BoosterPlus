package suppliers

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"
)

func mappingFixture() (RoutingDefinition, map[string]string) {
	identity := ProductIdentity{GameID: "6faf485a-eab8-4700-8c87-3e30bf003001", Edition: "mlbb", Benefit: "diamonds", Units: "86", Region: "global", Delivery: "id", Conditions: []string{"Excludes Indonesia", "No first-purchase bonus"}}
	fields := []Field{{ID: "player", Label: "Player ID", Kind: "text", Required: true}, {ID: "server", Label: "Server ID", Kind: "text", Required: true}}
	offer := Offer{ID: "86", Available: true, Cost: "1.80", Quantity: Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}, Fields: []Field{{ID: "player_id", Label: "Player ID", Kind: "text", Required: true}, {ID: "server_id", Label: "Server ID", Kind: "text", Required: true}}}
	binding := ListingBinding{Connection: FazerProduction, MerchantID: strings.Repeat("a", 64), Product: Product{ID: "topup:4", Kind: "topup", Offers: []Offer{offer}}, OfferID: offer.ID}
	value := RoutingDefinition{Identity: identity, Fields: fields, MarkupBPS: 1500, Candidates: []RoutingCandidate{{LinkID: uuid.NewString(), Revision: 1, Mapping: OfferMapping{Identity: identity, Binding: binding, Inputs: []InputMapping{{"player", "player_id"}, {"server", "server_id"}}}}}}
	return value, map[string]string{"player": "1234567", "server": "1234"}
}

func cloneMapping(t *testing.T, value RoutingDefinition) RoutingDefinition {
	t.Helper()
	raw, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	var result RoutingDefinition
	if err = json.Unmarshal(raw, &result); err != nil {
		t.Fatal(err)
	}
	return result
}

func TestReviewedIdentityDoesNotMergeDifferentBenefitsOrConditions(t *testing.T) {
	value, _ := mappingFixture()
	want, err := IdentityDigest(value.Identity)
	if err != nil {
		t.Fatal(err)
	}
	same := value.Identity
	same.Units, same.Conditions = "86.00", []string{"No first-purchase bonus", "Excludes Indonesia"}
	if got, e := IdentityDigest(same); e != nil || got != want {
		t.Fatal("display ordering or numeric precision changed identity", e)
	}
	same.Units = "1.50"
	fraction, fractionErr := IdentityDigest(same)
	same.Units = "1.5"
	if got, e := IdentityDigest(same); fractionErr != nil || e != nil || fraction != got {
		t.Fatal("exact fractional benefit rejected", fractionErr, e)
	}
	for name, change := range map[string]func(*ProductIdentity){
		"region":   func(v *ProductIdentity) { v.Region = "indonesia" },
		"bonus":    func(v *ProductIdentity) { v.Conditions = []string{"First purchase only"} },
		"diamonds": func(v *ProductIdentity) { v.Units = "78" },
		"delivery": func(v *ProductIdentity) { v.Delivery = "code" },
		"edition":  func(v *ProductIdentity) { v.Edition = "mlbb-adventure" },
	} {
		t.Run(name, func(t *testing.T) {
			other := value.Identity
			change(&other)
			if got, e := IdentityDigest(other); e != nil || got == want {
				t.Fatal("incompatible product merged", e)
			}
		})
	}
}

func TestMappingKeepsInputBytesAndValidatesEachProvider(t *testing.T) {
	value, inputs := mappingFixture()
	if err := ValidateRoutingDefinition(value); err != nil {
		t.Fatal(err)
	}
	mapping := value.Candidates[0].Mapping
	mapping.Binding.Product.Offers[0].Fields[0].Kind = "number"
	out, err := MapInputs(mapping, value.Fields, inputs)
	if err != nil || out["player_id"] != inputs["player"] || out["server_id"] != inputs["server"] || len(out) != 2 {
		t.Fatal("explicit input mapping failed", err)
	}
	inputs["player"] = "not-a-player-number"
	if out, err = MapInputs(mapping, value.Fields, inputs); err == nil || out != nil {
		t.Fatal("provider-specific validation bypassed")
	}
	inputs["player"] = "1234567"
	inputs["unexpected-secret"] = "private-synthetic-value"
	if out, err = MapInputs(mapping, value.Fields, inputs); err == nil || out != nil || strings.Contains(err.Error(), inputs["unexpected-secret"]) {
		t.Fatal("extra input accepted or leaked")
	}
}

func TestRoutingMappingRejectsAmbiguousOrUnsafeLinks(t *testing.T) {
	base, _ := mappingFixture()
	for name, change := range map[string]func(*RoutingDefinition){
		"wrong subject": func(v *RoutingDefinition) { v.Candidates[0].Mapping.Binding.MerchantID = "123" },
		"unreviewed": func(v *RoutingDefinition) {
			v.Candidates[0].Mapping.Binding.Product.ReviewIssues = []string{"unknown conditions"}
		},
		"region mismatch": func(v *RoutingDefinition) { v.Candidates[0].Mapping.Identity.Region = "indonesia" },
		"duplicate link":  func(v *RoutingDefinition) { v.Candidates = append(v.Candidates, v.Candidates[0]) },
		"duplicate source": func(v *RoutingDefinition) {
			b := v.Candidates[0]
			b.LinkID = uuid.NewString()
			v.Candidates = append(v.Candidates, b)
		},
		"missing map":         func(v *RoutingDefinition) { v.Candidates[0].Mapping.Inputs = v.Candidates[0].Mapping.Inputs[:1] },
		"duplicate target":    func(v *RoutingDefinition) { v.Candidates[0].Mapping.Inputs[1].ProviderFieldID = "player_id" },
		"duplicate canonical": func(v *RoutingDefinition) { v.Candidates[0].Mapping.Inputs[1].FieldID = "player" },
		"secret downgrade":    func(v *RoutingDefinition) { v.Candidates[0].Mapping.Binding.Product.Offers[0].Fields[0].Secret = true },
		"required downgrade":  func(v *RoutingDefinition) { v.Fields[0].Required = false },
		"transient": func(v *RoutingDefinition) {
			v.Candidates[0].Mapping.Binding.Product.Offers[0].Fields[0].Transient = true
		},
		"image":             func(v *RoutingDefinition) { v.Fields[0].Kind = "image" },
		"malformed pattern": func(v *RoutingDefinition) { v.Fields[0].Pattern = "[" },
		"empty select":      func(v *RoutingDefinition) { v.Fields[0].Kind = "select" },
		"duplicate options": func(v *RoutingDefinition) {
			v.Fields[0].Kind = "select"
			v.Fields[0].Options = []Option{{"x", "First"}, {"x", "Second"}}
		},
		"reversed bounds": func(v *RoutingDefinition) {
			a, b := Decimal("10"), Decimal("1")
			f := &v.Candidates[0].Mapping.Binding.Product.Offers[0].Fields[0]
			f.Kind, f.Min, f.Max = "number", &a, &b
		},
	} {
		t.Run(name, func(t *testing.T) {
			value := cloneMapping(t, base)
			change(&value)
			if ValidateRoutingDefinition(value) == nil {
				t.Fatal("unsafe mapping accepted")
			}
		})
	}
}

func TestRoutingSnapshotRejectsCostAboveCustomerAndWrongQuantity(t *testing.T) {
	definition, _ := mappingFixture()
	base := RoutingSnapshot{Version: 1, Identity: definition.Identity, Fields: definition.Fields, Candidates: definition.Candidates, MarkupBPS: 1500, Quantity: "1", MaximumCost: "1.80", HighestCost: "1.80", AmountMinor: "207", OriginalMinor: "207"}
	base.CapturedAt = time.Date(2026, 10, 26, 12, 0, 0, 0, time.UTC)
	base.Observations = []Observation{{CandidateID: definition.Candidates[0].LinkID, Revision: 1, State: ObservationAvailable, Quantity: "1", TotalCost: "1.80", ObservedAt: base.CapturedAt, ExpiresAt: base.CapturedAt.Add(time.Minute)}}
	if err := ValidateRoutingSnapshot(base); err != nil {
		t.Fatal(err)
	}
	for name, change := range map[string]func(*RoutingSnapshot){
		"cost ceiling":     func(v *RoutingSnapshot) { v.MaximumCost = "2.0701" },
		"cost basis":       func(v *RoutingSnapshot) { v.HighestCost = "2.0701" },
		"below cost":       func(v *RoutingSnapshot) { v.AmountMinor = "99" },
		"zero total":       func(v *RoutingSnapshot) { v.AmountMinor = "0" },
		"wrong quantity":   func(v *RoutingSnapshot) { v.Quantity = "2" },
		"unversioned":      func(v *RoutingSnapshot) { v.Version = 0 },
		"invalid discount": func(v *RoutingSnapshot) { v.OriginalMinor = "206" },
		"unsupported basis": func(v *RoutingSnapshot) {
			v.HighestCost, v.MaximumCost, v.AmountMinor, v.OriginalMinor = "0.01", "0.01", "100", "100"
		},
		"missing observations": func(v *RoutingSnapshot) { v.Observations = nil },
		"fabricated reduction": func(v *RoutingSnapshot) { v.AmountMinor = "200" },
	} {
		t.Run(name, func(t *testing.T) {
			value := base
			change(&value)
			if ValidateRoutingSnapshot(value) == nil {
				t.Fatal("invalid commercial snapshot accepted")
			}
		})
	}
	base.AmountMinor = "200"
	base.Discount = map[string]any{"source": "staff", "discount_id": uuid.NewString(), "discount_version": 1, "percent_off": 3, "original_minor": "207", "amount_off_minor": "7", "floor_reason": ""}
	if err := ValidateRoutingSnapshot(base); err != nil {
		t.Fatal("consistent captured reduction rejected", err)
	}
	base.Discount["amount_off_minor"] = "8"
	if ValidateRoutingSnapshot(base) == nil {
		t.Fatal("inconsistent reduction accepted")
	}
}

func TestMerchantIdentityNamespacesRemainSeparate(t *testing.T) {
	if !ValidMerchantIdentity(NexusProduction, "101") || ValidMerchantIdentity(NexusProduction, strings.Repeat("a", 64)) || ValidMerchantIdentity(FazerProduction, "101") || !ValidMerchantIdentity(FazerProduction, strings.Repeat("a", 64)) || ValidMerchantIdentity("unknown", "101") {
		t.Fatal("provider merchant namespaces were conflated")
	}
}

func TestMappingPreservesSelectValuesWithSpacesAndSlashes(t *testing.T) {
	definition, _ := mappingFixture()
	options := []Option{{"United States", "United States"}, {"EU/West", "EU West"}}
	definition.Fields[0].Kind, definition.Fields[0].Options = "select", options
	mapping := &definition.Candidates[0].Mapping
	mapping.Binding.Product.Offers[0].Fields[0].Kind = "select"
	mapping.Binding.Product.Offers[0].Fields[0].Options = options
	for _, value := range []string{"United States", "EU/West"} {
		out, err := MapInputs(*mapping, definition.Fields, map[string]string{"player": value, "server": "1234"})
		if err != nil || out["player_id"] != value {
			t.Fatal("valid option value altered or rejected", err)
		}
	}
}

func TestRoutingSnapshotAcceptsSubDollarWithoutWeakeningCostEvidence(t *testing.T) {
	definition, _ := mappingFixture()
	now := time.Date(2026, 10, 30, 12, 0, 0, 0, time.UTC)
	base := RoutingSnapshot{Version: 1, Identity: definition.Identity, Fields: definition.Fields, Candidates: definition.Candidates, MarkupBPS: 1500, Quantity: "1", MaximumCost: "0.34", HighestCost: "0.34", AmountMinor: "39", OriginalMinor: "39", CapturedAt: now}
	base.Observations = []Observation{{CandidateID: definition.Candidates[0].LinkID, Revision: 1, State: ObservationAvailable, Quantity: "1", TotalCost: "0.34", ObservedAt: now, ExpiresAt: now.Add(time.Minute)}}
	if err := ValidateRoutingSnapshot(base); err != nil {
		t.Fatal("positive cost-covered total rejected", err)
	}
	for name, change := range map[string]func(*RoutingSnapshot){
		"zero":                       func(v *RoutingSnapshot) { v.AmountMinor = "0" },
		"below cost":                 func(v *RoutingSnapshot) { v.AmountMinor = "33" },
		"higher ceiling":             func(v *RoutingSnapshot) { v.MaximumCost = "0.401" },
		"higher basis":               func(v *RoutingSnapshot) { v.HighestCost = "0.401" },
		"original less than payable": func(v *RoutingSnapshot) { v.OriginalMinor = "38" },
	} {
		t.Run(name, func(t *testing.T) {
			value := base
			change(&value)
			if ValidateRoutingSnapshot(value) == nil {
				t.Fatal("invalid sub-dollar snapshot accepted")
			}
		})
	}
}
