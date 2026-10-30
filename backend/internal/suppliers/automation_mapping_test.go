package suppliers

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"slices"
	"strings"
	"testing"
)

const automaticTestGame = "6faf485a-eab8-4700-8c87-3e30bf003001"

func automaticNexusFixture() Product {
	return Product{ID: "mlbb:diamonds-indonesia:86", GameID: "mlbb", CategoryID: "mlbb:diamonds-indonesia", Name: "86 Diamonds", Kind: "topup", Offers: []Offer{{ID: "default", Cost: "1", Available: true, SuggestedDelivery: "id", Quantity: Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}, Fields: []Field{{ID: "playerId", Label: "Player ID", Kind: "text", Required: true, Options: []Option{}}, {ID: "server", Label: "ZoneId", Kind: "text", Required: true, Options: []Option{}}}, ReviewIssues: []string{}}}}
}

func automaticFazerFixture() Product {
	key := func(parts ...string) string {
		raw, err := json.Marshal(parts)
		if err != nil {
			return ""
		}
		digest := sha256.Sum256(raw)
		return "fzr:" + hex.EncodeToString(digest[:])
	}
	category, offer := "mobile_legends_indonesia", "78_8_diamonds"
	note := "Region: ID\nMobile Legends top-up.\nEnter your Player ID and Server ID before placing the order.\nDiamonds are delivered directly to your account after the order is placed."
	return Product{ID: key("topup", category, offer), GameID: key("topup", category), CategoryID: key("topup", category), Name: "78 + 8 Diamonds", Kind: "topup", Description: note, ReviewIssues: []string{"conditions_not_reviewed", "input_semantics_need_review"}, Source: &SourceEvidence{Family: "topup", CategoryID: category, OfferID: offer, Fields: []json.RawMessage{json.RawMessage(`{"key":"player_id","label":"Player ID","type":"text"}`), json.RawMessage(`{"key":"server_id","label":"Server ID","type":"text"}`)}}, Offers: []Offer{{ID: offer, Cost: "1", Available: true, SuggestedDelivery: "id", Instruction: note, Quantity: Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}, Fields: []Field{{ID: "player_id", Label: "Player ID", Kind: "text", Options: []Option{}}, {ID: "server_id", Label: "Server ID", Kind: "text", Options: []Option{}}}, ReviewIssues: []string{"input_semantics_need_review"}}}}
}

func TestAutomaticMLBBEquivalentDiamondsAndNonmutatingFields(t *testing.T) {
	for _, pair := range []struct {
		connection Connection
		value      Product
	}{{NexusProduction, automaticNexusFixture()}, {FazerProduction, automaticFazerFixture()}} {
		before, err := json.Marshal(pair.value)
		if err != nil {
			t.Fatal(err)
		}
		got, err := AutomaticMLBBMapping(pair.connection, automaticTestGame, pair.value, pair.value.Offers[0].ID)
		if err != nil || got.Identity.Units != "86" || got.Identity.Region != "ID" || got.Identity.Benefit != "diamonds" || got.Title != "86 Diamonds" || len(got.Identity.Conditions) != 0 || len(got.Fields) != 2 || !got.Fields[0].Required || got.Fields[0].ID != "player_id" {
			t.Fatalf("supported offer failed normalization: %v", err)
		}
		after, err := json.Marshal(pair.value)
		if err != nil {
			t.Fatal(err)
		}
		if string(before) != string(after) {
			t.Fatal("mutated imported or accepted source")
		}
	}
	first, err := AutomaticMLBBMapping(NexusProduction, automaticTestGame, automaticNexusFixture(), "default")
	if err != nil {
		t.Fatal(err)
	}
	second, err := AutomaticMLBBMapping(FazerProduction, automaticTestGame, automaticFazerFixture(), "78_8_diamonds")
	if err != nil {
		t.Fatal(err)
	}
	a, err := IdentityDigest(first.Identity)
	if err != nil {
		t.Fatal(err)
	}
	b, err := IdentityDigest(second.Identity)
	if err != nil {
		t.Fatal(err)
	}
	if a != b {
		t.Fatal("exact equivalent regional diamonds did not match")
	}
}

func TestAutomaticMLBBRejectsAmbiguousOrContradictoryIdentity(t *testing.T) {
	for name, change := range map[string]func(*Product){
		"wrong game":            func(p *Product) { p.GameID = "ml-adventure" },
		"wrong native amount":   func(p *Product) { p.Name = "87 Diamonds" },
		"conditional bonus":     func(p *Product) { p.Name = "50 + 5 Diamonds (First Top-Up Bonus)" },
		"unknown conditions":    func(p *Product) { p.Description = "Only eligible for first purchases" },
		"wrong global metadata": func(p *Product) { p.Region.Global = true },
		"unknown region":        func(p *Product) { p.CategoryID = "mlbb:diamonds-special"; p.ID = p.CategoryID + ":86" },
		"credential":            func(p *Product) { p.Offers[0].Fields[0].Secret = true },
		"changed input meaning": func(p *Product) { p.Offers[0].Fields[0].Label = "Password" },
		"duplicate semantic":    func(p *Product) { p.Offers[0].Fields[1].ID = "userId"; p.Offers[0].Fields[1].Label = "User ID" },
		"optional recipient":    func(p *Product) { p.Offers[0].Fields[0].Required = false },
		"interactive":           func(p *Product) { p.Offers[0].GooglePrompt = true },
	} {
		t.Run(name, func(t *testing.T) {
			p := automaticNexusFixture()
			change(&p)
			if _, err := AutomaticMLBBMapping(NexusProduction, automaticTestGame, p, "default"); err == nil {
				t.Fatal("ambiguous identity became automatic")
			}
		})
	}
}

func TestAutomaticMLBBFieldRefreshKeepsCommercialSnapshot(t *testing.T) {
	old := automaticNexusFixture()
	fresh := automaticNexusFixture()
	fresh.Offers[0].Fields[0].ID, fresh.Offers[0].Fields[1].ID = "userId", "serverId"
	fresh.Offers[0].Fields[1].Label = "Server ID"
	fresh.Offers[0].Cost = "2.55"
	if !AutomaticMLBBFieldRefresh(old, fresh, "default") {
		t.Fatal("known alias required manual editing")
	}
	fresh.Name = "172 Diamonds"
	if AutomaticMLBBFieldRefresh(old, fresh, "default") {
		t.Fatal("changed benefit was treated as a cosmetic name")
	}
	fresh.Name = "86 Diamonds"
	fresh.Region.ExcludedCountries = []string{"ID"}
	if AutomaticMLBBFieldRefresh(old, fresh, "default") {
		t.Fatal("recipient refresh changed region agreement")
	}
	fresh = automaticNexusFixture()
	fresh.Offers[0].Fields = append(fresh.Offers[0].Fields, Field{ID: "password", Label: "Password", Kind: "text", Required: true, Secret: true})
	if AutomaticMLBBFieldRefresh(old, fresh, "default") {
		t.Fatal("new credentials automatically captured")
	}
}

func TestAutomaticMLBBFazerNativeAndDescriptorEvidence(t *testing.T) {
	for name, change := range map[string]func(*Product){
		"native identity": func(p *Product) { p.Source.CategoryID = "mobile_legends_global" },
		"new note":        func(p *Product) { p.Description += "\nOnly new accounts"; p.Offers[0].Instruction = p.Description },
		"unknown descriptor": func(p *Product) {
			p.Source.Fields[0] = json.RawMessage(`{"key":"player_id","label":"Player ID","type":"text","regex":"^a$"}`)
		},
		"mismatched label":  func(p *Product) { p.Offers[0].Fields[0].Label = "Player" },
		"unsupported issue": func(p *Product) { p.ReviewIssues = append(p.ReviewIssues, "quantity_not_supported") },
	} {
		t.Run(name, func(t *testing.T) {
			p := automaticFazerFixture()
			change(&p)
			if _, err := AutomaticMLBBMapping(FazerProduction, automaticTestGame, p, p.Offers[0].ID); err == nil {
				t.Fatal("unverified supplier evidence became publishable")
			}
		})
	}
}

func TestAutomaticMLBBGlobalConditionsPreventFalseMerge(t *testing.T) {
	p := automaticFazerFixture()
	p.Description, p.Offers[0].Instruction = automaticFazerGlobalNote, automaticFazerGlobalNote
	conditions, err := automaticFazerConditions(p, p.Offers[0], "GLOBAL", "86 Diamonds")
	if err != nil || !slices.Equal(conditions, []string{"excluded-countries:BR,ID,MY,PH,RU,SG"}) {
		t.Fatal("lost pack-specific exclusions", err)
	}
	other, err := automaticFazerConditions(p, p.Offers[0], "GLOBAL", "11 Diamonds")
	if err != nil || !slices.Equal(other, []string{"excluded-countries:BR,ID"}) {
		t.Fatal("lost category exclusions", err)
	}
	p.Description = strings.Replace(p.Description, "BR regions", "TR regions", 1)
	p.Offers[0].Instruction = p.Description
	if _, err = automaticFazerConditions(p, p.Offers[0], "GLOBAL", "86 Diamonds"); err == nil {
		t.Fatal("unreviewed geographic change ignored")
	}
}

func TestAutomaticMLBBPassesCodesAndQuantityAreDistinct(t *testing.T) {
	p := automaticNexusFixture()
	p.ID, p.CategoryID, p.Name = "mlbb:pass-indonesia:weekly", "mlbb:pass-indonesia", "Weekly"
	pass, err := AutomaticMLBBMapping(NexusProduction, automaticTestGame, p, "default")
	if err != nil || pass.Family != "weekly-pass" || pass.Title != "Weekly Pass" || pass.Identity.Units != "1" {
		t.Fatal("pass identity", err)
	}
	p = automaticNexusFixture()
	p.ID, p.CategoryID, p.Kind = "mlbb:diamonds-ru-code:86", "mlbb:diamonds-ru-code", "cdkey"
	p.Offers[0].Fields, p.Offers[0].SuggestedDelivery = []Field{}, "code"
	code, err := AutomaticMLBBMapping(NexusProduction, automaticTestGame, p, "default")
	if err != nil || code.Family != "diamond-code" || code.Identity.Delivery != "code" || code.Identity.Region != "RU" {
		t.Fatal("code identity", err)
	}
}

func TestAutomaticMLBBCountryPolicyRequiresCompleteMeaning(t *testing.T) {
	for _, value := range []Region{{PolicyKind: "allow"}, {PolicyKind: "deny"}, {PolicyCountries: []string{"ID"}}, {PolicyKind: "worldwide", PolicyCountries: []string{"ID"}}} {
		if _, err := automaticNexusConditions(value, "GLOBAL"); err == nil {
			t.Fatal("incomplete country policy accepted")
		}
	}
	for _, kind := range []string{"allow", "deny"} {
		conditions, err := automaticNexusConditions(Region{PolicyKind: kind, PolicyCountries: []string{"ID", "BR"}}, "GLOBAL")
		if err != nil || len(conditions) != 2 || conditions[0] != "country-policy:"+kind || conditions[1] != "policy-countries:BR,ID" {
			t.Fatal("country policy lost exact meaning", conditions, err)
		}
	}
}

func TestAutomaticFazerVoucherExclusionsDoNotApplyToDirectTopups(t *testing.T) {
	note := "Region: Global\nMobile Legends: Bang Bang diamond vouchers (codes).\nNot a direct top-up — redeem the code in the in-game shop."
	p := Product{Source: &SourceEvidence{Family: "gift_card", CategoryID: "mobile_legends_voucher_global"}, Description: note}
	conditions, err := automaticFazerConditions(p, Offer{Instruction: note}, "GLOBAL", "56 Diamonds")
	if err != nil || !slices.Equal(conditions, []string{"excluded-countries:BR,ID,MY,PH,RU,SG", "redemption:mlbb-official-redeem"}) {
		t.Fatal("confirmed voucher restrictions lost", err)
	}
	direct := automaticFazerFixture()
	conditions, err = automaticFazerConditions(direct, direct.Offers[0], "ID", "86 Diamonds")
	if err != nil || len(conditions) != 0 {
		t.Fatal("voucher restrictions applied to direct topup", err)
	}
}
