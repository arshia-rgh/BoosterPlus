package suppliers

import (
	"encoding/json"
	"reflect"
	"testing"
)

func TestProductNoticesRequireExactFazerGlobalMLBBVoucher(t *testing.T) {
	for _, tc := range []struct {
		name                   string
		connection             Connection
		kind, family, category string
		want                   bool
	}{
		{"matching", FazerProduction, "gift_card", "gift_card", "mobile_legends_voucher_global", true},
		{"other-provider", NexusProduction, "gift_card", "gift_card", "mobile_legends_voucher_global", false},
		{"direct-topup", FazerProduction, "topup", "topup", "mobile_legends_global", false},
		{"future-region", FazerProduction, "gift_card", "gift_card", "mobile_legends_voucher_india", false},
		{"other-game", FazerProduction, "gift_card", "gift_card", "valorant_voucher_global", false},
		{"wrong-family", FazerProduction, "gift_card", "topup", "mobile_legends_voucher_global", false},
		{"missing-source", FazerProduction, "gift_card", "", "", false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			product := Product{Kind: tc.kind, Name: "Global MLBB voucher", Region: Region{Global: true}}
			if tc.family != "" {
				product.Source = &SourceEvidence{Family: tc.family, CategoryID: tc.category}
			}
			before, err := json.Marshal(product)
			if err != nil {
				t.Fatal(err)
			}
			notices := ProductNotices(tc.connection, product)
			if tc.want && !reflect.DeepEqual(notices, []string{MLBBGlobalVoucherRestriction}) || !tc.want && len(notices) != 0 {
				t.Fatal("incorrect restriction scope", notices)
			}
			after, err := json.Marshal(product)
			if err != nil || string(before) != string(after) {
				t.Fatal("notice mutated imported evidence", err)
			}
		})
	}
}

func TestRoutingNoticesDeduplicateWithoutChangingBindings(t *testing.T) {
	binding := ListingBinding{Connection: FazerProduction, Product: Product{Kind: "gift_card", Source: &SourceEvidence{Family: "gift_card", CategoryID: "mobile_legends_voucher_global"}}}
	value := RoutingDefinition{Identity: ProductIdentity{Delivery: "code"}, Candidates: []RoutingCandidate{{Mapping: OfferMapping{Binding: binding}}, {Mapping: OfferMapping{Binding: binding}}}}
	if got := RoutingNotices(&value); !reflect.DeepEqual(got, []string{MLBBGlobalVoucherRestriction}) {
		t.Fatal("duplicate or missing restriction", got)
	}
	value.Identity.Delivery = "id"
	if len(RoutingNotices(&value)) != 0 || len(RoutingNotices(nil)) != 0 {
		t.Fatal("notice applied outside voucher delivery")
	}
}
