package shop

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func cloneAutomationDefinition(t *testing.T, value suppliers.RoutingDefinition) suppliers.RoutingDefinition {
	t.Helper()
	raw, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	var out suppliers.RoutingDefinition
	if err = json.Unmarshal(raw, &out); err != nil {
		t.Fatal(err)
	}
	return out
}

func TestAutomaticCatalogStableMappingIgnoresOnlyObservationMetadata(t *testing.T) {
	old := routingDefinitionFixture()
	if _, err := json.Marshal(automationStableMapping(old.Candidates[0].Mapping)); err != nil {
		t.Fatal("stable mapping cannot be compared as stored JSON", err)
	}
	for name, change := range map[string]func(*suppliers.RoutingDefinition){
		"import": func(v *suppliers.RoutingDefinition) {
			v.Candidates[0].Mapping.Binding.ImportID = "next-complete-import"
		},
		"price": func(v *suppliers.RoutingDefinition) { v.Candidates[0].Mapping.Binding.Product.Offers[0].Cost = "1234" },
		"availability": func(v *suppliers.RoutingDefinition) {
			v.Candidates[0].Mapping.Binding.Product.Offers[0].Available = false
		},
		"metadata": func(v *suppliers.RoutingDefinition) {
			flag := false
			v.Candidates[0].Mapping.Binding.Product.IsReleased = &flag
		},
		"revision": func(v *suppliers.RoutingDefinition) { v.Candidates[0].Revision++ },
	} {
		t.Run(name, func(t *testing.T) {
			updated := cloneAutomationDefinition(t, old)
			change(&updated)
			before, err := json.Marshal(updated)
			if err != nil {
				t.Fatal(err)
			}
			if !automationSameRouting(old, updated) {
				t.Fatal("observation-only refresh manufactured a publication")
			}
			after, err := json.Marshal(updated)
			if err != nil || string(after) != string(before) {
				t.Fatal("comparison mutated immutable source")
			}
		})
	}
	for name, change := range map[string]func(*suppliers.RoutingDefinition){
		"fields": func(v *suppliers.RoutingDefinition) {
			v.Candidates[0].Mapping.Binding.Product.Offers[0].Fields[0].ID = "new-player"
		},
		"conditions": func(v *suppliers.RoutingDefinition) { v.Identity.Conditions = []string{"first-purchase-only"} },
		"override":   func(v *suppliers.RoutingDefinition) { v.OverrideMinor = "12000" },
		"markup":     func(v *suppliers.RoutingDefinition) { v.MarkupBPS = 2000 },
		"source":     func(v *suppliers.RoutingDefinition) { v.Candidates[0].Mapping.Binding.Product.ID = "different" },
		"merchant":   func(v *suppliers.RoutingDefinition) { v.Candidates[0].Mapping.Binding.MerchantID = "different" },
		"removed":    func(v *suppliers.RoutingDefinition) { v.Candidates = v.Candidates[:1] },
	} {
		t.Run(name, func(t *testing.T) {
			updated := cloneAutomationDefinition(t, old)
			change(&updated)
			if automationSameRouting(old, updated) {
				t.Fatal("substantive change bypassed new publication")
			}
		})
	}
}

func TestAutomaticCatalogPublicProjectionPreservesApprovedArtworkTerms(t *testing.T) {
	base := product()
	before := base
	next, err := automationPublicValue(base, routingDefinitionFixture(), "2500", "Global")
	if err != nil || next.Asset != base.Asset || next.AssetSource != base.AssetSource || next.Policy.CancellationTerms != base.Policy.CancellationTerms || next.Policy.RefundTerms != base.Policy.RefundTerms || next.Policy.Fees != base.Policy.Fees || next.Policy.DeliveryMaxHours != 0 || len(next.Recipient) != 0 || !next.Reviewed || next.Variants[0].UnitAmountMinor != "2500" || next.Variants[0].Region != "Global" {
		t.Fatal("automatic publication lost reviewed content", err)
	}
	if !sameDocument(base, before) {
		t.Fatal("template was mutated")
	}
	base.Asset = ""
	if _, err = automationPublicValue(base, routingDefinitionFixture(), "2500", "Global"); err == nil {
		t.Fatal("unapproved artwork became public")
	}
}

func TestAutomaticCatalogDescriptionKeepsMeaningfulRestrictionsWithoutSources(t *testing.T) {
	value := suppliers.AutomaticMapping{Title: "86 Diamonds", RegionLabel: "Global", Identity: suppliers.ProductIdentity{Delivery: "id", Conditions: []string{"excluded-countries:BR,ID,MY", "allowed-countries:PH,SG"}}}
	got := automationDescription(value)
	for _, want := range []string{"86 Diamonds", "Global", "Instant top-up", "BR, ID, MY", "PH, SG"} {
		if !strings.Contains(got, want) {
			t.Fatal("missing public product restriction")
		}
	}
	for _, secret := range []string{"Nexus", "Fazer", "15%", "markup", "provider", "supplier"} {
		if strings.Contains(got, secret) {
			t.Fatal("private sourcing disclosed")
		}
	}
	value.Identity.Delivery = "code"
	got = automationDescription(value)
	if !strings.Contains(got, "Instant digital code") || strings.Contains(got, "Enter your Player ID") {
		t.Fatal("code product requests account identifiers")
	}
	value.Identity.Conditions = []string{"country-policy:deny", "policy-countries:ID,BR", "redemption:mlbb-in-game-shop"}
	got = automationDescription(value)
	if !strings.Contains(got, "Not available for accounts in ID, BR") || !strings.Contains(got, "Mobile Legends in-game shop") {
		t.Fatal("specific country/redemption conditions were hidden")
	}
}
