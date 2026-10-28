package fazercards

import (
	"encoding/json"
	"slices"
	"strings"
	"testing"
)

func TestNormalizationPreservesDistinctOffersAndUnreviewedConditions(t *testing.T) {
	id := "same-native-id"
	topup := TopUpOffers{Category: Category{ID: "global", Name: "Global", Note: "Excludes Indonesia; bonus eligibility varies"}, Kind: TopUp,
		Fields: []json.RawMessage{json.RawMessage(`{"key":"player_id","label":"Player ID","type":"text","required":true}`)},
		Offers: []TopUpOffer{{ID: &id, Name: "86 diamonds", Cost: "1.82345"}, {Name: "Unidentified", Cost: "0"}}}
	products, err := NormalizeTopUps(topup)
	if err != nil || len(products) != 2 || products[0].Offers[0].Cost != "1.82345" || !products[0].Offers[0].Available || products[1].Offers[0].Available || products[0].Region.Global || !slices.Contains(products[0].ReviewIssues, "conditions_not_reviewed") {
		t.Fatal("source evidence guessed or discarded", err)
	}
	if products[0].Description != topup.Note || string(products[0].Source.Fields[0]) != string(topup.Fields[0]) || products[0].Source.OfferID != id {
		t.Fatal("native evidence lost")
	}
	stock, minimum, maximum := 2, 1, 10
	codes, err := NormalizeGiftCards(GiftCards{Category: topup.Category, Kind: GiftCard, Offers: []GiftCardOffer{{ID: &id, Name: "86 diamond code", Cost: "1.82", Stock: &stock, Minimum: &minimum, Maximum: &maximum}}})
	if err != nil || codes[0].ID == products[0].ID || codes[0].CategoryID == products[0].CategoryID || codes[0].Offers[0].SuggestedDelivery != "code" || codes[0].Offers[0].Quantity.Max != "10" || codes[0].Source.Stock == nil || *codes[0].Source.Stock != 2 {
		t.Fatal("code and top-up conflated or stock ignored", err)
	}
	topup.Offers = append(topup.Offers, topup.Offers[0])
	if _, err = NormalizeTopUps(topup); err == nil {
		t.Fatal("duplicate native offer accepted")
	}
}

func TestNormalizationBoundsSharedMetadataExpansion(t *testing.T) {
	value := TopUpOffers{Category: Category{ID: "large", Name: "Synthetic large category", Note: strings.Repeat("n", 20000)}, Kind: TopUp, Fields: []json.RawMessage{}, Offers: []TopUpOffer{}}
	// The wire representation is bounded; duplicating category descriptions
	// across normalized products must still stop at the stored-page budget.
	for range 10000 {
		value.Offers = append(value.Offers, TopUpOffer{Name: "Unidentified", Cost: "1"})
	}
	if products, err := NormalizeTopUps(value); err == nil || products != nil {
		t.Fatal("unbounded normalized expansion accepted")
	}
}

func TestNormalizationKeepsUnknownFieldSemanticsAndQuantityOnHold(t *testing.T) {
	for _, raw := range []string{
		`{"key":"player","label":"Player","type":"text"}`,
		`{"key":"player","label":"Player","type":"text","required":true,"condition":"private-rule"}`,
		`{"key":"password","label":"Password","type":"text","required":true}`,
		`{"key":"player","label":"Player","type":"select","required":true}`,
	} {
		_, issues := normalizedFields([]json.RawMessage{json.RawMessage(raw)})
		if len(issues) == 0 {
			t.Fatal("unsupported semantics silently approved")
		}
	}
	stock, minimum, maximum, id := 200, 101, 200, "code"
	products, err := NormalizeGiftCards(GiftCards{Category: Category{ID: "codes", Name: "Codes"}, Kind: GiftCard, Offers: []GiftCardOffer{{ID: &id, Name: "Code", Cost: "1", Stock: &stock, Minimum: &minimum, Maximum: &maximum}}})
	if err != nil || products[0].Offers[0].Available || !slices.Contains(products[0].ReviewIssues, "quantity_not_supported") || products[0].Offers[0].Quantity.Min != "101" || products[0].Offers[0].Quantity.Max != "200" {
		t.Fatal("unsupported gift quantity approved or lost", err)
	}
}
