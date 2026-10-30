//go:build integration

package integration

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

type nativeFazerFixture struct {
	*fazercards.PurchaseClient
	quote                 *purchaseProvider
	mu                    sync.Mutex
	posts, lists, details int
	nativeWire            bool
	charges               int
	firstBody, firstKey   string
	afterAccount          func()
	afterPost             func()
	key, player           string
	status                string
	amount                string
	fail                  string
	loseResponse          bool
	HTTPError             int
	noOrder               bool
	readHTTPError         int
	retryAfter            string
	orderOverride         map[string]any
	kind                  fazercards.Kind
}

func (f *nativeFazerFixture) QuoteOffer(ctx context.Context, product suppliers.Product, offer string, qty suppliers.Decimal) (suppliers.Quote, error) {
	return f.quote.QuoteOffer(ctx, product, offer, qty)
}

type nativeFixtureTransport struct {
	handler func(*http.Request) (*http.Response, error)
}

func (r nativeFixtureTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	return r.handler(request)
}

func nativeFazerSetup(t *testing.T) (*routingPrepareFixture, *nativeFazerFixture) {
	t.Helper()
	return nativeFazerSetupKind(t, fazercards.TopUp)
}

func nativeFazerSetupKind(t *testing.T, kind fazercards.Kind, fazerRestrictions ...string) (*routingPrepareFixture, *nativeFazerFixture) {
	t.Helper()
	const account = `{"ok":true,"login":"synthetic-shop","createdAt":"2026-10-26T09:12:52.230Z","plan":"trial","planExpiresAt":"2026-10-31T09:12:52.230Z","subscriptionActive":true}`
	merchant, err := (fazercards.Account{Login: "synthetic-shop", CreatedAt: "2026-10-26T09:12:52.230Z"}).Fingerprint()
	if err != nil {
		t.Fatal(err)
	}
	id := "86-diamonds"
	var products []suppliers.Product
	if kind == fazercards.GiftCard {
		stock, minimum, maximum := 10, 1, 10
		products, err = fazercards.NormalizeGiftCards(fazercards.GiftCards{Kind: kind, Category: fazercards.Category{ID: "mlbb-global", Name: "Synthetic MLBB"}, Offers: []fazercards.GiftCardOffer{{ID: &id, Name: "86 Diamonds code", Cost: "1", Stock: &stock, Minimum: &minimum, Maximum: &maximum}}})
	} else {
		products, err = fazercards.NormalizeTopUps(fazercards.TopUpOffers{Kind: fazercards.TopUp, Category: fazercards.Category{ID: "mlbb-global", Name: "Synthetic MLBB"}, Fields: []json.RawMessage{json.RawMessage(`{"key":"player_id","label":"Player ID","type":"text","required":true}`)}, Offers: []fazercards.TopUpOffer{{ID: &id, Name: "86 Diamonds", Cost: "1"}}})
	}
	if err != nil {
		t.Fatal(err)
	}
	product, err := fazercards.ReviewedProduct(products[0], products[0].Offers[0].Fields)
	if err != nil {
		t.Fatal(err)
	}
	f := newRoutingPrepareFixtureSource(t, &product, merchant, fazerRestrictions...)
	// #nosec G101 -- Synthetic fixture credential; the isolated transport rejects all other destinations.
	client, err := fazercards.NewPurchaseClient(fazercards.Config{APIKey: "fc_synthetic_test_key", ExpectedAccountPin: merchant, Now: func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) }})
	if err != nil {
		t.Fatal(err)
	}
	native := &nativeFazerFixture{PurchaseClient: client, quote: f.fazer, status: "processing", amount: "1", kind: kind}
	previous := http.DefaultTransport
	http.DefaultTransport = nativeFixtureTransport{handler: func(r *http.Request) (*http.Response, error) {
		if r.URL.Host != "api.fzr.cards" || r.URL.Scheme != "https" || r.Header.Get("X-Api-Key") != "fc_synthetic_test_key" {
			return nil, errors.New("unexpected isolated fixture request")
		}
		native.mu.Lock()
		defer native.mu.Unlock()
		status := 200
		body := account
		header := http.Header{"Content-Type": []string{"application/json"}}
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/api/v2/me":
			if native.afterAccount != nil {
				native.afterAccount()
			}
		case r.Method == http.MethodPost && (r.URL.Path == "/api/v2/topups/order" || r.URL.Path == "/api/v2/giftcards/order"):
			native.posts++
			var request struct {
				Category string            `json:"category_id"`
				Offer    string            `json:"offer_id"`
				Card     string            `json:"card_id"`
				Quantity int               `json:"quantity"`
				Fields   map[string]string `json:"fields"`
			}
			raw, readErr := io.ReadAll(r.Body)
			if readErr != nil {
				return nil, readErr
			}
			if native.firstKey != "" && (native.firstKey != r.Header.Get("Idempotency-Key") || native.firstBody != string(raw)) {
				return nil, errors.New("changed persisted key or payload")
			}
			if native.firstKey == "" {
				native.firstKey, native.firstBody = r.Header.Get("Idempotency-Key"), string(raw)
			}
			if decodeErr := json.Unmarshal(raw, &request); decodeErr != nil {
				return nil, decodeErr
			}
			if request.Category != "mlbb-global" {
				return nil, errors.New("wrong native fixture category")
			}
			if kind == fazercards.GiftCard {
				if r.URL.Path != "/api/v2/giftcards/order" || request.Card != id || request.Offer != "" || request.Quantity != 1 || len(request.Fields) != 0 {
					return nil, errors.New("wrong giftcard fixture payload")
				}
			} else if r.URL.Path != "/api/v2/topups/order" || request.Offer != id || request.Card != "" || request.Quantity != 0 || len(request.Fields) != 1 {
				return nil, errors.New("wrong topup fixture payload")
			}
			if native.afterPost != nil {
				native.afterPost()
			}
			native.key, native.player = r.Header.Get("Idempotency-Key"), request.Fields["player_id"]
			if native.HTTPError == 0 && !native.noOrder && native.charges == 0 {
				native.charges++
			}
			if native.loseResponse {
				return nil, errors.New("synthetic lost response")
			}
			if native.HTTPError != 0 {
				status = native.HTTPError
				header.Set("Retry-After", native.retryAfter)
				body = `{"ok":false,"error":"private synthetic recipient failure"}`
			} else {
				body = routingPrepareJSON(t, map[string]any{"ok": true, "order": native.order()})
			}
		case r.Method == http.MethodGet && r.URL.Path == "/api/v2/orders":
			native.lists++
			items := []map[string]any{}
			if !native.noOrder {
				items = append(items, native.order())
			}
			body = routingPrepareJSON(t, map[string]any{"ok": true, "items": items, "total": len(items), "page": 1, "limit": 100})
		case r.Method == http.MethodGet && r.URL.Path == "/api/v2/orders/ord-123":
			native.details++
			body = routingPrepareJSON(t, map[string]any{"ok": true, "order": native.order()})
		default:
			return nil, errors.New("unexpected fixture operation")
		}
		if r.Method == http.MethodGet && strings.HasPrefix(r.URL.Path, "/api/v2/orders") && native.readHTTPError != 0 {
			status, body = native.readHTTPError, `{"ok":false,"error":"synthetic read failure"}`
			header.Set("Retry-After", native.retryAfter)
		}
		return &http.Response{StatusCode: status, Header: header, Body: io.NopCloser(strings.NewReader(body)), Request: r}, nil
	}}
	t.Cleanup(func() { http.DefaultTransport = previous })
	if err = f.worker.AddNativeFazer(native, true); err != nil {
		t.Fatal(err)
	}
	return f, native
}

func (f *nativeFazerFixture) order() map[string]any {
	if f.nativeWire {
		return f.nativeOrder()
	}
	value := map[string]any{"id": "9007199254740993", "public_id": "ord-123", "idempotency_key": f.key, "type": "topup", "status": f.status, "currency": "USD", "amount": f.amount, "quantity": "1", "category_id": "mlbb-global", "offer_id": "86-diamonds", "player_id": f.player, "created_at": "2026-10-26T10:00:00Z", "updated_at": "2026-10-26T10:00:01Z"}
	if f.kind == fazercards.GiftCard {
		value["type"], value["card_id"] = "giftcard", "86-diamonds"
		delete(value, "offer_id")
		delete(value, "player_id")
	}
	if f.status == "failed" || f.status == "refund" {
		value["fail_reason"] = f.fail
	}
	for key, override := range f.orderOverride {
		if override == nil {
			delete(value, key)
		} else {
			value[key] = override
		}
	}
	return value
}

func nativeAdvance(f *routingPrepareFixture) {
	f.base.auth.clock.Add(int64((3 * time.Minute) / time.Second))
}

func (f *nativeFazerFixture) nativeOrder() map[string]any {
	value := map[string]any{"id": "ord-123", "kind": string(f.kind), "category_id": "mlbb-global", "status": f.status, "total_usd": f.amount, "created_at": "2026-10-26T10:00:00Z", "completed_at": nil, "fail_reason": nil, "status_history": []map[string]string{{"status": "created", "at": "2026-10-26T10:00:00Z"}, {"status": f.status, "at": "2026-10-26T10:00:01Z"}}}
	if f.kind == fazercards.GiftCard {
		value["card_id"], value["quantity"], value["price_usd_per_unit"], value["cards"] = "86-diamonds", 1, f.amount, []string{}
	} else {
		value["offer_id"], value["price_usd"], value["fields"] = "86-diamonds", f.amount, map[string]string{"player_id": f.player}
	}
	if f.status == "completed" {
		value["completed_at"] = "2026-10-26T10:00:01.001Z"
	}
	if f.status == "failed" || f.status == "refund" {
		value["fail_reason"] = f.fail
	}
	for k, v := range f.orderOverride {
		if v == nil {
			delete(value, k)
		} else {
			value[k] = v
		}
	}
	return value
}
