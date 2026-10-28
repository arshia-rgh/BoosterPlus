package fazercards

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

const topupQuoteBody = `{"ok":true,"kind":"topup","category_id":"mlbb","name":"Mobile Legends","note":"Global excluding Indonesia","offers":[{"offer_id":"86","name":"86 Diamonds","price_usd":"1.2345"}],"fields":[{"key":"player_id","label":"Player ID","type":"text"}]}`
const codeQuoteBody = `{"ok":true,"kind":"gift_card","category_id":"mlbb","name":"Mobile Legends codes","note":"Reviewed code rules","offers":[{"card_id":"86","name":"86 Diamonds code","price_usd":"1.23","stock":100,"min_order_quantity":1,"max_order_quantity":10}]}`

func reviewedQuoteFixture(t *testing.T, body string, kind Kind) suppliers.Product {
	t.Helper()
	var products []suppliers.Product
	var err error
	if kind == TopUp {
		var wire TopUpOffers
		if e := json.Unmarshal([]byte(body), &wire); e != nil {
			t.Fatal(e)
		}
		products, err = NormalizeTopUps(wire)
	} else {
		var wire GiftCards
		if e := json.Unmarshal([]byte(body), &wire); e != nil {
			t.Fatal(e)
		}
		products, err = NormalizeGiftCards(wire)
	}
	if err != nil {
		t.Fatal(err)
	}
	fields := []suppliers.Field{}
	if kind == TopUp {
		fields = []suppliers.Field{{ID: "player_id", Label: "Player ID", Kind: "text", Required: true}}
	}
	product, err := ReviewedProduct(products[0], fields)
	if err != nil {
		t.Fatal(err)
	}
	return product
}

func TestFazerFreshQuoteChecksExactRequirementsAndPrice(t *testing.T) {
	reviewed := reviewedQuoteFixture(t, topupQuoteBody, TopUp)
	for name, body := range map[string]string{
		"unchanged":          topupQuoteBody,
		"price":              strings.Replace(topupQuoteBody, `"1.2345"`, `"2.0001"`, 1),
		"region":             strings.Replace(topupQuoteBody, "excluding Indonesia", "excluding Brazil", 1),
		"unknown field rule": strings.Replace(topupQuoteBody, `"type":"text"`, `"type":"text","pattern":"[0-9]+"`, 1),
		"missing offer":      strings.Replace(topupQuoteBody, `"offer_id":"86"`, `"offer_id":"87"`, 1),
	} {
		t.Run(name, func(t *testing.T) {
			client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
				if r.Method != http.MethodGet || r.URL.Path != "/api/v2/topups/offers" || r.URL.Query().Get("category_id") != "mlbb" {
					t.Error("wrong read")
				}
				reply(t, w, body)
			})
			quote, err := client.QuoteOffer(t.Context(), reviewed, "86", "1")
			switch name {
			case "unchanged":
				if err != nil || quote.TotalCost != "1.2345" {
					t.Fatal(err)
				}
			case "price":
				if err != nil || quote.TotalCost != "2.0001" {
					t.Fatal("price not fresh", err)
				}
			case "missing offer":
				if !errors.Is(err, suppliers.ErrUnavailable) {
					t.Fatal(err)
				}
			default:
				if !errors.Is(err, suppliers.ErrChanged) {
					t.Fatal("changed requirements accepted", err)
				}
			}
		})
	}
}

func TestFazerCodeStockIsAvailabilityNotChangedRequirements(t *testing.T) {
	reviewed := reviewedQuoteFixture(t, codeQuoteBody, GiftCard)
	body := strings.Replace(codeQuoteBody, `"stock":100`, `"stock":2`, 1)
	client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, body) })
	if quote, err := client.QuoteOffer(t.Context(), reviewed, "86", "2"); err != nil || quote.TotalCost != "2.46" || quote.Offer.Quantity.Max != "10" {
		t.Fatal("stock change became requirements hold", err)
	}
	if _, err := client.QuoteOffer(t.Context(), reviewed, "86", "3"); !errors.Is(err, suppliers.ErrUnavailable) {
		t.Fatal("requested quantity exceeded stock", err)
	}
	body = strings.Replace(body, `"max_order_quantity":10`, `"max_order_quantity":5`, 1)
	if _, err := client.QuoteOffer(t.Context(), reviewed, "86", "2"); !errors.Is(err, suppliers.ErrChanged) {
		t.Fatal("changed contractual limit ignored", err)
	}
}

func TestFazerReviewDoesNotGuessOptionalOrIgnoreUnknownRules(t *testing.T) {
	var wire TopUpOffers
	if err := json.Unmarshal([]byte(topupQuoteBody), &wire); err != nil {
		t.Fatal(err)
	}
	products, err := NormalizeTopUps(wire)
	if err != nil {
		t.Fatal(err)
	}
	fields := []suppliers.Field{{ID: "player_id", Label: "Player ID", Kind: "text"}}
	if _, err = ReviewedProduct(products[0], fields); err == nil {
		t.Fatal("unknown required field downgraded")
	}
	fields[0].Required = true
	if _, err = ReviewedProduct(products[0], fields); err != nil {
		t.Fatal(err)
	}
	wire.Fields[0] = json.RawMessage(`{"key":"player_id","label":"Player ID","type":"text","unknown_rule":true}`)
	products, err = NormalizeTopUps(wire)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = ReviewedProduct(products[0], fields); err == nil {
		t.Fatal("unknown source rule silently approved")
	}
}
