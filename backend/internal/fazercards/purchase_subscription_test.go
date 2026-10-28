package fazercards

import (
	"errors"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestInactiveSubscriptionStopsQuotesAndCreatesButKeepsPrivateReads(t *testing.T) {
	var inactive atomic.Bool
	var catalogReads, orderReads atomic.Int32
	client := accountFixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/api/v2/me":
			body := accountBody
			if inactive.Load() {
				body = strings.Replace(body, `"subscriptionActive":true`, `"subscriptionActive":false`, 1)
			}
			reply(t, w, body)
		case "/api/v2/topups/offers":
			catalogReads.Add(1)
			reply(t, w, topupQuoteBody)
		case "/api/v2/orders/ord-123":
			orderReads.Add(1)
			reply(t, w, jsonFixture(t, map[string]any{"ok": true, "order": orderFixture()}))
		default:
			t.Error("unexpected operation reached supplier", r.Method, r.URL.Path)
		}
	}, false)
	reviewed := reviewedQuoteFixture(t, topupQuoteBody, TopUp)
	if quote, err := client.QuoteOffer(t.Context(), reviewed, "86", "1"); err != nil || quote.TotalCost != "1.2345" {
		t.Fatal("active subscription quote", err)
	}
	before := catalogReads.Load()
	inactive.Store(true)
	quote, err := client.QuoteOffer(t.Context(), reviewed, "86", "1")
	if !errors.Is(err, ErrSubscriptionInactive) || !errors.Is(err, suppliers.ErrUnavailable) || quote.Connection != suppliers.FazerProduction || quote.MerchantID != client.accountPin || quote.Product.ID != reviewed.ID || quote.Offer.ID != "86" || quote.Offer.Available || quote.TotalCost != "" || catalogReads.Load() != before {
		t.Fatal("inactive quote did not retain exact unavailable evidence", err)
	}
	purchase := &PurchaseClient{reader: client}
	result, err := purchase.Create(t.Context(), preparedFixture(t))
	if !errors.Is(err, ErrSubscriptionInactive) || result.State != CreationNotSent || result.HTTPStatus != 0 {
		t.Fatal("inactive final create attempted a purchase", err)
	}
	if _, err = client.TopUpOffers(t.Context(), "mlbb"); err != nil || catalogReads.Load() != before+1 {
		t.Fatal("subscription expiry disabled private catalog", err)
	}
	if _, err = purchase.Order(t.Context(), "ord-123"); err != nil || orderReads.Load() != 1 {
		t.Fatal("subscription expiry disabled existing order reconciliation", err)
	}
}

func TestSubscriptionReadFailureIsUnknownNotConfirmedInactive(t *testing.T) {
	reviewed := reviewedQuoteFixture(t, topupQuoteBody, TopUp)
	client := accountFixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v2/me" {
			t.Error("unexpected purchase/catalog request")
		}
		w.WriteHeader(http.StatusServiceUnavailable)
		reply(t, w, `{"ok":false}`)
	}, false)
	quote, err := client.QuoteOffer(t.Context(), reviewed, "86", "1")
	if err == nil || errors.Is(err, ErrSubscriptionInactive) || errors.Is(err, suppliers.ErrUnavailable) || quote.Product.ID != "" {
		t.Fatal("uncertain account read manufactured inactive product", err)
	}
	result, err := (&PurchaseClient{reader: client}).Create(t.Context(), preparedFixture(t))
	if err == nil || errors.Is(err, ErrSubscriptionInactive) || result.State != CreationNotSent {
		t.Fatal("uncertain subscription allowed POST", err)
	}
}
