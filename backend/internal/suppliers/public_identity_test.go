package suppliers

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"slices"
	"strings"
	"testing"
)

func automaticFazerGlobalFixture(t *testing.T, offer, name string) Product {
	t.Helper()
	p := automaticFazerFixture()
	category := "mobile_legends_global"
	key := func(parts ...string) string {
		raw, err := json.Marshal(parts)
		if err != nil {
			t.Fatal(err)
		}
		digest := sha256.Sum256(raw)
		return "fzr:" + hex.EncodeToString(digest[:])
	}
	p.ID, p.GameID, p.CategoryID, p.Name = key("topup", category, offer), key("topup", category), key("topup", category), name
	p.Description = automaticFazerGlobalNote
	p.Source.CategoryID, p.Source.OfferID = category, offer
	p.Offers[0].ID, p.Offers[0].Instruction = offer, automaticFazerGlobalNote
	return p
}

func TestPublicIdentityMergesBonusTotalsAcrossSuppliersButKeepsRestrictions(t *testing.T) {
	nexus := automaticNexusFixture()
	nexus.ID, nexus.CategoryID = "mlbb:diamonds-global:86", "mlbb:diamonds-global"
	a, err := AutomaticMLBBMapping(NexusProduction, automaticTestGame, nexus, "default")
	if err != nil {
		t.Fatal(err)
	}
	b, err := AutomaticMLBBMapping(FazerProduction, automaticTestGame, automaticFazerGlobalFixture(t, "78_8_diamonds", "78 + 8 Diamonds"), "78_8_diamonds")
	if err != nil {
		t.Fatal(err)
	}
	if b.Identity.Units != "86" || !slices.Contains(b.Identity.Conditions, "excluded-countries:BR,ID,MY,PH,RU,SG") || len(a.Identity.Conditions) != 0 {
		t.Fatal("fixture identities unexpected", a.Identity, b.Identity)
	}
	exactA, errA := IdentityDigest(a.Identity)
	exactB, errB := IdentityDigest(b.Identity)
	if errA != nil || errB != nil || exactA == exactB {
		t.Fatal("exact offer identities lost their different restrictions")
	}
	if !SamePublicIdentity(a.Identity, b.Identity) {
		t.Fatal("78 + 8 and 86 Diamonds Global are not one public product")
	}
	public := a.Identity
	public.Conditions = CommonConditions([]ProductIdentity{a.Identity, b.Identity})
	if len(public.Conditions) != 0 {
		t.Fatal("one offer's restriction became a public restriction", public.Conditions)
	}
	if !OfferEligible(public, a.Identity) || OfferEligible(public, b.Identity) {
		t.Fatal("restricted offer treated as eligible for unrestricted terms")
	}
	only := b.Identity
	only.Conditions = CommonConditions([]ProductIdentity{b.Identity})
	if !OfferEligible(only, b.Identity) {
		t.Fatal("single restricted offer cannot serve its own accepted terms")
	}
	definition := RoutingDefinition{Identity: public, Fields: a.Fields, MarkupBPS: 1500}
	for i, mapped := range []AutomaticMapping{a, b} {
		connection := []Connection{NexusProduction, FazerProduction}[i]
		merchant := map[Connection]string{NexusProduction: "101", FazerProduction: strings.Repeat("a", 64)}[connection]
		definition.Candidates = append(definition.Candidates, RoutingCandidate{LinkID: []string{"11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"}[i], Revision: 1, Mapping: OfferMapping{Identity: mapped.Identity, Binding: ListingBinding{Connection: connection, MerchantID: merchant, Product: mapped.Product, OfferID: mapped.Product.Offers[0].ID}, Inputs: mapped.Inputs}})
	}
	if err = ValidateRoutingDefinition(definition); err != nil {
		t.Fatal("one product with differently restricted offers rejected", err)
	}
	definition.Identity.Conditions = []string{"excluded-countries:BR,ID,MY,PH,RU,SG"}
	if ValidateRoutingDefinition(definition) == nil {
		t.Fatal("public restriction not shared by every offer accepted")
	}
}

func TestPublicIdentityKeepsDistinctRegionsDeliveryAndEntitlements(t *testing.T) {
	base := ProductIdentity{GameID: automaticTestGame, Edition: "Mobile Legends: Bang Bang", Benefit: "diamonds", Units: "12", Region: "GLOBAL", Delivery: "id", Conditions: []string{}}
	same := base
	same.Units, same.Conditions = "12.0", []string{"excluded-countries:BR"}
	if !SamePublicIdentity(base, same) {
		t.Fatal("equivalent units or restrictions split the public product")
	}
	spelled := base
	spelled.Edition, spelled.Benefit = " mobile legends:  BANG bang ", "Diamonds"
	if !SamePublicIdentity(base, spelled) {
		t.Fatal("case or spacing in reviewed text split the public product")
	}
	for name, change := range map[string]func(*ProductIdentity){
		"region":    func(v *ProductIdentity) { v.Region = "ID" },
		"delivery":  func(v *ProductIdentity) { v.Delivery = "code" },
		"benefit":   func(v *ProductIdentity) { v.Benefit = "weekly-diamond-pass" },
		"units":     func(v *ProductIdentity) { v.Units = "13" },
		"game":      func(v *ProductIdentity) { v.GameID = "11111111-1111-4111-8111-111111111111" },
		"edition":   func(v *ProductIdentity) { v.Edition = "Mobile Legends: Adventure" },
		"pass size": func(v *ProductIdentity) { v.Benefit, v.Units = "weekly-diamond-pass", "3" },
	} {
		other := base
		change(&other)
		if SamePublicIdentity(base, other) {
			t.Fatal("distinct product merged:", name)
		}
	}
}

func TestPublicIdentityNormalizesRegionAliases(t *testing.T) {
	for want, values := range map[string][]string{
		"TR":     {"TR", "Turkey", "Türkiye", "turkiye", " tr "},
		"ID":     {"ID", "Indonesia"},
		"MY,SG":  {"MY,SG", "SG,MY", "Singapore,Malaysia", "sg, my"},
		"GLOBAL": {"GLOBAL", "Global", "worldwide"},
	} {
		for _, value := range values {
			if got := NormalizeRegion(value); got != want {
				t.Fatal("region alias", value, got, want)
			}
		}
	}
	if NormalizeRegion("Global") == NormalizeRegion("Indonesia") || NormalizeRegion("TR") == NormalizeRegion("US") {
		t.Fatal("different regions normalized together")
	}
	a := ProductIdentity{GameID: automaticTestGame, Edition: "Mobile Legends: Bang Bang", Benefit: "diamonds", Units: "86", Region: "Turkey", Delivery: "id"}
	b := a
	b.Region = "TR"
	if !SamePublicIdentity(a, b) {
		t.Fatal("Turkey/TR split one product")
	}
}

func TestPublicIdentityNeverMergesConditionalBonusesOrPasses(t *testing.T) {
	bonus := automaticNexusFixture()
	bonus.ID, bonus.CategoryID, bonus.Name = "mlbb:packs-philippines:50-5-diamonds-first-top-up-bonus", "mlbb:packs-philippines", "50 + 5 Diamonds (First Top-Up Bonus)"
	if _, err := AutomaticMLBBMapping(NexusProduction, automaticTestGame, bonus, "default"); err == nil {
		t.Fatal("conditional first top-up bonus advertised as guaranteed diamonds")
	}
	pass := automaticNexusFixture()
	pass.ID, pass.CategoryID, pass.Name = "mlbb:pass-indonesia:weekly", "mlbb:pass-indonesia", "Weekly"
	weekly, err := AutomaticMLBBMapping(NexusProduction, automaticTestGame, pass, "default")
	if err != nil {
		t.Fatal(err)
	}
	diamonds, err := AutomaticMLBBMapping(NexusProduction, automaticTestGame, automaticNexusFixture(), "default")
	if err != nil {
		t.Fatal(err)
	}
	if SamePublicIdentity(weekly.Identity, diamonds.Identity) {
		t.Fatal("a pass merged with diamonds")
	}
}

func TestSameSupplierOffersAreDistinctProducts(t *testing.T) {
	nexusA := SourceRef{NexusProduction, "101", "mlbb:pass-global:weekly-diamond", "default"}
	nexusB := SourceRef{NexusProduction, "101", "mlbb:pass-global:weekly", "default"}
	fazer := SourceRef{FazerProduction, "aaaa", "fzr:weekly", "weekly_pass"}
	if !DistinctSupplierProducts([]SourceRef{nexusA}, []SourceRef{nexusB}) {
		t.Fatal("two offers of one supplier treated as one product")
	}
	if DistinctSupplierProducts([]SourceRef{nexusA}, []SourceRef{fazer}) {
		t.Fatal("equivalent offers of different suppliers treated as distinct")
	}
	if DistinctSupplierProducts([]SourceRef{nexusA, fazer}, []SourceRef{nexusA}) {
		t.Fatal("listings sharing an exact offer treated as distinct")
	}
	if DistinctSupplierProducts([]SourceRef{nexusA}, []SourceRef{{NexusSandbox, "101", nexusB.ProductID, "default"}}) {
		t.Fatal("different supplier accounts compared as one supplier")
	}
	candidate := func(ref SourceRef) RoutingCandidate {
		return RoutingCandidate{Mapping: OfferMapping{Binding: ListingBinding{Connection: ref.Connection, MerchantID: ref.MerchantID, Product: Product{ID: ref.ProductID}, OfferID: ref.OfferID}}}
	}
	if SingleOfferPerSupplier(RoutingDefinition{Candidates: []RoutingCandidate{candidate(nexusA), candidate(fazer)}}) != nil {
		t.Fatal("one offer per supplier refused")
	}
	if SingleOfferPerSupplier(RoutingDefinition{Candidates: []RoutingCandidate{candidate(nexusA), candidate(nexusB)}}) == nil {
		t.Fatal("two different products of one supplier linked as one listing")
	}
	if SingleSource(RoutingDefinition{Candidates: []RoutingCandidate{candidate(fazer)}}) != nil {
		t.Fatal("single provider refused")
	}
	if SingleSource(RoutingDefinition{Candidates: []RoutingCandidate{candidate(nexusA), candidate(fazer)}}) == nil || SingleSource(RoutingDefinition{}) == nil {
		t.Fatal("a product with more than one provider (or none) accepted")
	}
}

// Owner (30 October 2026): FazerCards' Weekly Pass is Nexus' Weekly Diamond
// Pass; Nexus' own Weekly Pass is a different product.
func TestWeeklyPassEquivalence(t *testing.T) {
	nexus := func(sku, name string) ProductIdentity {
		p := automaticNexusFixture()
		p.ID, p.CategoryID, p.Name = "mlbb:pass-indonesia:"+sku, "mlbb:pass-indonesia", name
		mapped, err := AutomaticMLBBMapping(NexusProduction, automaticTestGame, p, "default")
		if err != nil {
			t.Fatal(sku, err)
		}
		return mapped.Identity
	}
	key := func(parts ...string) string {
		raw, err := json.Marshal(parts)
		if err != nil {
			t.Fatal(err)
		}
		digest := sha256.Sum256(raw)
		return "fzr:" + hex.EncodeToString(digest[:])
	}
	fazer := automaticFazerFixture()
	fazer.Name, fazer.Source.OfferID, fazer.Offers[0].ID = "Weekly Pass", "weekly_pass", "weekly_pass"
	fazer.ID = key("topup", fazer.Source.CategoryID, "weekly_pass")
	mapped, err := AutomaticMLBBMapping(FazerProduction, automaticTestGame, fazer, "weekly_pass")
	if err != nil {
		t.Fatal(err)
	}
	diamondPass, weeklyPass := nexus("weekly-diamond", "Weekly Diamond Pass"), nexus("weekly", "Weekly Pass")
	if !SamePublicIdentity(mapped.Identity, diamondPass) || mapped.Title != "Weekly Diamond Pass" {
		t.Fatal("FazerCards Weekly Pass is not the Nexus Weekly Diamond Pass")
	}
	if SamePublicIdentity(diamondPass, weeklyPass) || SamePublicIdentity(mapped.Identity, weeklyPass) {
		t.Fatal("Nexus Weekly Pass merged with the Weekly Diamond Pass")
	}
}

func TestProviderIdentityKeyKeepsProvidersApart(t *testing.T) {
	identity := ProductIdentity{GameID: automaticTestGame, Edition: "Mobile Legends: Bang Bang", Benefit: "diamonds", Units: "86", Region: "ID", Delivery: "id", Conditions: []string{}}
	nexus := []SourceRef{{NexusProduction, "101", "mlbb:diamonds-indonesia:86", "default"}}
	other := []SourceRef{{NexusProduction, "101", "mlbb:packs-indonesia:86", "default"}}
	fazer := []SourceRef{{FazerProduction, "aaaa", "fzr:86", "78_8_diamonds"}}
	a, errA := ProviderIdentityKey(identity, nexus)
	b, errB := ProviderIdentityKey(identity, other)
	c, errC := ProviderIdentityKey(identity, fazer)
	if errA != nil || errB != nil || errC != nil || a != b || a == c {
		t.Fatal("provider scope wrong", errA, errB, errC)
	}
	if _, err := ProviderIdentityKey(identity, nil); err == nil {
		t.Fatal("identity without a provider accepted")
	}
}
