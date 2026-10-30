package fazercards

import (
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strings"
	"testing"
)

// Synthetic catalog evidence reproduces the zero-stock shape without retaining
// supplier credentials, account details or production prices.
const soldOutCards = `{"ok":true,"kind":"gift_card","category_id":"test_us","name":"Test cards","offers":[{"card_id":"small","name":"Small card","price_usd":"1","stock":2,"min_order_quantity":1,"max_order_quantity":2},{"card_id":"large","name":"Large card","price_usd":"2","stock":0,"min_order_quantity":1,"max_order_quantity":0}]}`

func TestGiftCardSoldOutZeroMaximumDoesNotDiscardCategory(t *testing.T) {
	client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.Path != "/api/v2/giftcards/cards" || r.URL.Query().Get("category_id") != "test_us" {
			t.Error("unexpected request")
			return
		}
		reply(t, w, soldOutCards)
	})
	cards, err := client.GiftCards(t.Context(), "test_us")
	if err != nil {
		t.Fatal(err)
	}
	products, err := NormalizeGiftCards(cards)
	if err != nil || len(products) != 2 {
		t.Fatal("sold-out row discarded the category", err)
	}
	if !products[0].Offers[0].Available || products[0].Offers[0].Quantity.Max != "2" {
		t.Fatal("unrelated available row changed")
	}
	sold := products[1]
	if sold.Source == nil || sold.Source.Stock == nil || *sold.Source.Stock != 0 || sold.Source.Minimum == nil || *sold.Source.Minimum != 1 || sold.Source.Maximum == nil || *sold.Source.Maximum != 0 || sold.Source.OfferID != "large" {
		t.Fatal("actual stock or quantity evidence lost")
	}
	if sold.Offers[0].Available || sold.Offers[0].Quantity.Min != "1" || sold.Offers[0].Quantity.Max != "1" || !slices.Contains(sold.ReviewIssues, "source_out_of_stock") || !slices.Contains(sold.ReviewIssues, "conditions_not_reviewed") {
		t.Fatal("sold-out evidence became eligible")
	}
}

func TestGiftCardSoldOutExceptionRejectsOtherInvalidBounds(t *testing.T) {
	for name, replacement := range map[string]string{
		"stock available":           `"stock":1,"min_order_quantity":1,"max_order_quantity":0`,
		"negative stock":            `"stock":-1,"min_order_quantity":1,"max_order_quantity":0`,
		"negative maximum":          `"stock":0,"min_order_quantity":1,"max_order_quantity":-1`,
		"zero minimum":              `"stock":0,"min_order_quantity":0,"max_order_quantity":0`,
		"different inverted bounds": `"stock":0,"min_order_quantity":2,"max_order_quantity":1`,
		"unsupported zero maximum":  `"stock":0,"min_order_quantity":2,"max_order_quantity":0`,
		"missing stock":             `"min_order_quantity":1,"max_order_quantity":0`,
		"null maximum":              `"stock":0,"min_order_quantity":1,"max_order_quantity":null`,
	} {
		t.Run(name, func(t *testing.T) {
			body := strings.Replace(soldOutCards, `"stock":0,"min_order_quantity":1,"max_order_quantity":0`, replacement, 1)
			client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, body) })
			if _, err := client.GiftCards(t.Context(), "test_us"); !errors.Is(err, ErrEvidence) {
				t.Fatal("invalid bounds accepted by catalog reader", err)
			}
			var cards GiftCards
			if err := json.Unmarshal([]byte(body), &cards); err != nil {
				t.Fatal(err)
			}
			if products, err := NormalizeGiftCards(cards); !errors.Is(err, ErrEvidence) || products != nil {
				t.Fatal("invalid bounds accepted by normalizer", err)
			}
		})
	}
}
