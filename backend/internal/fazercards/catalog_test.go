package fazercards

import (
	"errors"
	"net/http"
	"strings"
	"testing"
)

const categoryOne = `{"ok":true,"kind":"topup","items":[{"category_id":"mobile_legends_global","name":"Mobile Legends Global","note":"Region eligibility remains reviewed","imageurl":null}],"meta":{"total":2,"limit":500,"next_cursor":"page&two","has_more":true}}`
const categoryTwo = `{"ok":true,"kind":"topup","items":[{"category_id":"mobile_legends_indonesia","name":"Mobile Legends Indonesia"}],"meta":{"total":2,"limit":500,"next_cursor":null,"has_more":false}}`
const offersBody = `{"ok":true,"kind":"topup","category_id":"mobile_legends_global","name":"Mobile Legends Global","note":"Not available in ID or BR","offers":[{"offer_id":"78_8","name":"78 + 8 Diamonds","price_usd":"1.1023"},{"offer_id":null,"name":"Unavailable pack","price_usd":"0"}],"fields":[{"key":"player_id","label":"Player ID","type":"text","future_constraint":"preserved"},{"key":"server_id","label":"Server ID","type":"text"}]}`

func TestCategoriesCompletePaginationAndQueryEncoding(t *testing.T) {
	client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v2/topups" || r.URL.Query().Get("limit") != "500" || r.URL.Query().Get("include_ui") != "1" {
			t.Error("wrong catalog query")
		}
		switch r.URL.Query().Get("cursor") {
		case "":
			reply(t, w, categoryOne)
		case "page&two":
			reply(t, w, categoryTwo)
		default:
			t.Error("cursor was not escaped")
		}
	})
	items, err := client.Categories(t.Context(), TopUp)
	if err != nil || len(items) != 2 || items[1].ID != "mobile_legends_indonesia" {
		t.Fatal("incomplete catalog", err)
	}
}

func TestCategoriesRejectPartialOrInconsistentSnapshots(t *testing.T) {
	for name, second := range map[string]string{
		"loop":                 categoryOne,
		"changed total":        strings.Replace(categoryTwo, `"total":2`, `"total":3`, 1),
		"duplicate ID":         strings.Replace(categoryTwo, "mobile_legends_indonesia", "mobile_legends_global", 1),
		"empty remainder":      strings.Replace(categoryTwo, `[{"category_id":"mobile_legends_indonesia","name":"Mobile Legends Indonesia"}]`, `[]`, 1),
		"wrong family":         strings.Replace(categoryTwo, `"kind":"topup"`, `"kind":"gift_card"`, 1),
		"missing metadata":     `{"ok":true,"kind":"topup","items":[]}`,
		"missing continuation": strings.Replace(categoryTwo, `"has_more":false`, `"has_more":true`, 1),
	} {
		t.Run(name, func(t *testing.T) {
			client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
				if r.URL.Query().Get("cursor") == "" {
					reply(t, w, categoryOne)
				} else {
					reply(t, w, second)
				}
			})
			if items, err := client.Categories(t.Context(), TopUp); !errors.Is(err, ErrEvidence) || items != nil {
				t.Fatal("partial catalog escaped", err)
			}
		})
	}
	client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("cursor") == "" {
			reply(t, w, categoryOne)
		} else {
			w.WriteHeader(http.StatusServiceUnavailable)
		}
	})
	if items, err := client.Categories(t.Context(), TopUp); !errors.Is(err, ErrUnavailable) || items != nil {
		t.Fatal("partial import on network failure", err)
	}
}

func TestOffersRetainCompositeIdentityAndConditions(t *testing.T) {
	client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v2/topups/offers" || r.URL.Query().Get("category_id") != "mobile_legends_global" {
			t.Error("incorrect offer identity")
		}
		reply(t, w, offersBody)
	})
	offers, err := client.TopUpOffers(t.Context(), "mobile_legends_global")
	if err != nil || len(offers.Offers) != 2 || offers.Offers[1].ID != nil || offers.Offers[0].Cost != "1.1023" || !strings.Contains(string(offers.Fields[0]), "future_constraint") || offers.Note != "Not available in ID or BR" {
		t.Fatal("offer evidence discarded or rounded", err)
	}
	if _, err = client.TopUpOffers(t.Context(), "wrong/../category"); !errors.Is(err, ErrInvalid) {
		t.Fatal("accepted invalid ID")
	}
}

func TestOffersRejectAmbiguousIdentityOrMissingInputs(t *testing.T) {
	for name, body := range map[string]string{
		"wrong category":  strings.Replace(offersBody, `"category_id":"mobile_legends_global"`, `"category_id":"mobile_legends_indonesia"`, 1),
		"null price":      strings.Replace(offersBody, `"price_usd":"1.1023"`, `"price_usd":null`, 1),
		"duplicate offer": strings.Replace(offersBody, `"offer_id":null`, `"offer_id":"78_8"`, 1),
		"duplicate field": strings.Replace(offersBody, `"key":"server_id"`, `"key":"player_id"`, 1),
		"missing fields":  strings.Replace(offersBody, `"fields":`, `"omitted":`, 1),
		"null offers":     `{"ok":true,"kind":"topup","category_id":"mobile_legends_global","name":"Global","offers":null,"fields":[]}`,
	} {
		t.Run(name, func(t *testing.T) {
			client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, body) })
			if _, err := client.TopUpOffers(t.Context(), "mobile_legends_global"); !errors.Is(err, ErrEvidence) {
				t.Fatal("accepted malformed offer", err)
			}
		})
	}
}

func TestGiftCardStockAndQuantityRemainDistinctFromTopups(t *testing.T) {
	const body = `{"ok":true,"kind":"gift_card","category_id":"mlbb_code","name":"MLBB codes","offers":[{"card_id":"86","name":"86 Diamonds code","price_usd":"1.0500","stock":0,"min_order_quantity":1,"max_order_quantity":5}]}`
	client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v2/giftcards/cards" {
			t.Error("wrong code endpoint")
		}
		reply(t, w, body)
	})
	cards, err := client.GiftCards(t.Context(), "mlbb_code")
	if err != nil || len(cards.Offers) != 1 || *cards.Offers[0].Stock != 0 || *cards.Offers[0].Maximum != 5 {
		t.Fatal("wrong code offer", err)
	}
	for _, bad := range []string{strings.Replace(body, `"stock":0`, `"stock":-1`, 1), strings.Replace(body, `"max_order_quantity":5`, `"max_order_quantity":-1`, 1), strings.Replace(body, `"stock":0,`, "", 1)} {
		client = fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, bad) })
		if _, err = client.GiftCards(t.Context(), "mlbb_code"); !errors.Is(err, ErrEvidence) {
			t.Fatal("invalid code bounds accepted", err)
		}
	}
}

func TestGiftCardUnavailableRowsAreRetainedForReview(t *testing.T) {
	client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) {
		reply(t, w, `{"ok":true,"kind":"gift_card","category_id":"mlbb_code","name":"MLBB codes","offers":[{"card_id":null,"name":"Unavailable code","price_usd":"0","stock":0,"min_order_quantity":1,"max_order_quantity":1}]}`)
	})
	cards, err := client.GiftCards(t.Context(), "mlbb_code")
	if err != nil || len(cards.Offers) != 1 || cards.Offers[0].ID != nil || cards.Offers[0].Cost != "0" {
		t.Fatal("lost unavailable discovery row", err)
	}
}

func TestEveryCatalogPathValidatesImageMetadata(t *testing.T) {
	image := `"imageurl":"` + strings.Repeat("x", 2049) + `",`
	cases := []struct {
		name, body string
		run        func(*Client) error
	}{
		{"categories", `{"ok":true,"kind":"topup","items":[{` + image + `"category_id":"mlbb","name":"MLBB"}],"meta":{"total":1,"limit":500,"next_cursor":null,"has_more":false}}`, func(c *Client) error { _, err := c.Categories(t.Context(), TopUp); return err }},
		{"topups", `{"ok":true,` + image + `"kind":"topup","category_id":"mlbb","name":"MLBB","offers":[],"fields":[]}`, func(c *Client) error { _, err := c.TopUpOffers(t.Context(), "mlbb"); return err }},
		{"codes", `{"ok":true,` + image + `"kind":"gift_card","category_id":"mlbb","name":"MLBB","offers":[]}`, func(c *Client) error { _, err := c.GiftCards(t.Context(), "mlbb"); return err }},
	}
	for _, row := range cases {
		t.Run(row.name, func(t *testing.T) {
			client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, row.body) })
			if err := row.run(client); !errors.Is(err, ErrEvidence) {
				t.Fatal("unbounded category metadata", err)
			}
		})
	}
}
