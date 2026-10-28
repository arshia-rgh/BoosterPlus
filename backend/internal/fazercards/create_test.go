package fazercards

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

func createFixtureClient(t *testing.T, handler http.HandlerFunc) *PurchaseClient {
	t.Helper()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Api-Key") != fixtureKey || r.Header.Get("Authorization") != "" || strings.Contains(r.URL.String(), fixtureKey) {
			t.Error("unsafe credential transport")
		}
		if r.Method == http.MethodGet && r.URL.Path == "/api/v2/me" {
			reply(t, w, accountBody)
			return
		}
		if r.Method != http.MethodPost {
			t.Error("unexpected operation")
		}
		handler(w, r)
	}))
	t.Cleanup(server.Close)
	client, err := NewPurchaseClient(Config{APIKey: fixtureKey, ExpectedAccountPin: newCreateExpectation(t).AccountPin})
	if err != nil {
		t.Fatal(err)
	}
	client.reader.origin = server.URL
	return client
}

func preparedFixture(t *testing.T) PreparedCreate {
	t.Helper()
	request, err := BuildCreateRequest(newCreateExpectation(t))
	if err != nil {
		t.Fatal(err)
	}
	return request
}

func TestCreateBindsOneExactReceiptAndKeepsPriceRaceAtPlayoraExpense(t *testing.T) {
	var calls atomic.Int32
	request := preparedFixture(t)
	client := createFixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		if r.URL.Path != "/api/v2/topups/order" || r.Header.Get("Idempotency-Key") != fixtureOrderKey || r.Header.Get("Content-Type") != "application/json" || r.URL.RawQuery != "" {
			t.Error("wrong native dispatch")
		}
		body, err := io.ReadAll(r.Body)
		if err != nil {
			t.Error(err)
			return
		}
		defer clear(body)
		if string(body) != string(request.RequestBody()) {
			t.Error("persisted body changed during dispatch")
		}
		reply(t, w, jsonFixture(t, map[string]any{"ok": true, "order": orderFixture()}))
	})
	result, err := client.Create(t.Context(), request)
	if err != nil || calls.Load() != 1 || result.State != CreationAccepted || result.HTTPStatus != 200 || result.Order.PublicID != "ord-123" || result.Bound.ActualCost != "1.234567890123456789" || !result.Bound.CostIncreased {
		t.Fatal("creation evidence lost", err)
	}
	if _, err = BindOrder(newCreateExpectation(t), result.Order); !errors.Is(err, ErrEvidence) {
		t.Fatal("POST receipt substituted for authenticated full GET", err)
	}
	if jsonFixture(t, result) != `{"state":"accepted"}` {
		t.Fatal("private creation fields exposed")
	}
	if private := result.Diagnostic(); len(private) == 0 || !strings.Contains(string(private), "ord-123") || strings.Contains(string(private), fixtureKey) {
		t.Fatal("private successful creation evidence missing or key exposed")
	}
	for _, text := range []string{fmt.Sprintf("%v %+v %#v", request, request, request), fmt.Sprintf("%v %+v %#v", result, result, result)} {
		if strings.Contains(text, "synthetic-player") || strings.Contains(text, fixtureOrderKey) || strings.Contains(text, "1.23456789") {
			t.Fatal("private dispatch details leaked in formatting")
		}
	}
}

func TestCreationDiagnosticIsBoundedAndRedactsAuthentication(t *testing.T) {
	client := createFixtureClient(t, func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusUnprocessableEntity)
		reply(t, w, fixtureKey+strings.Repeat("x", 40000))
	})
	result, err := client.Create(t.Context(), preparedFixture(t))
	if !errors.Is(err, ErrCreationUncertain) || result.State != CreationUncertain {
		t.Fatal("HTTP failure changed outcome", err)
	}
	private := string(result.Diagnostic())
	if len(private) > 34000 || strings.Contains(private, fixtureKey) || !strings.Contains(private, "[redacted]") || !strings.Contains(private, `"truncated":true`) {
		t.Fatal("diagnostic exceeded bound or exposed authentication")
	}
}

func TestCreationHTTPFailuresNeverGrantRetryOrNoCharge(t *testing.T) {
	for _, status := range []int{400, 401, 403, 404, 409, 422, 429, 500, 502, 503, 201} {
		var calls atomic.Int32
		client := createFixtureClient(t, func(w http.ResponseWriter, _ *http.Request) {
			calls.Add(1)
			w.Header().Set("Retry-After", "19")
			w.WriteHeader(status)
			reply(t, w, `{"ok":false,"code":"insufficient_balance","error":"private-recipient-value"}`)
		})
		result, err := client.Create(t.Context(), preparedFixture(t))
		if !errors.Is(err, ErrCreationUncertain) || result.State != CreationUncertain || result.HTTPStatus != status || result.RetryAfter != 19*time.Second || calls.Load() != 1 || result.Order.PublicID != "" {
			t.Fatal("HTTP status inferred absence/retry", err)
		}
		if strings.Contains(err.Error(), "private") || strings.Contains(err.Error(), "insufficient") {
			t.Fatal("raw diagnostics exposed")
		}
	}
}

func TestCreationRejectsIncompleteContradictoryAndAmbiguousResponses(t *testing.T) {
	for name, change := range map[string]func(map[string]any){
		"key":               func(v map[string]any) { v["idempotency_key"] = "other-attempt" },
		"product":           func(v map[string]any) { v["offer_id"] = "another-offer" },
		"region":            func(v map[string]any) { v["category_id"] = "another-region" },
		"recipient":         func(v map[string]any) { v["server_id"] = "another-zone" },
		"missing recipient": func(v map[string]any) { delete(v, "server_id") },
		"missing amount":    func(v map[string]any) { delete(v, "amount") },
		"wrong currency":    func(v map[string]any) { v["currency"] = "EUR" },
		"missing reference": func(v map[string]any) { delete(v, "idempotency_key") },
	} {
		t.Run(name, func(t *testing.T) {
			body := orderFixture()
			change(body)
			client := createFixtureClient(t, func(w http.ResponseWriter, _ *http.Request) {
				reply(t, w, jsonFixture(t, map[string]any{"ok": true, "order": body}))
			})
			result, err := client.Create(t.Context(), preparedFixture(t))
			if !errors.Is(err, ErrCreationUncertain) || result.State != CreationUncertain || result.Order.PublicID != "" {
				t.Fatal("contradictory response accepted", err)
			}
		})
	}
	for _, body := range []string{`{"ok":false}`, `{"ok":true,"order":null}`, `{"ok":true,"order":{},"Order":{}}`, `{"ok":true,"order":{}} {}`, `{"ok":true,"padding":"` + strings.Repeat("x", maxResponse) + `"}`} {
		client := createFixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, body) })
		result, err := client.Create(t.Context(), preparedFixture(t))
		if !errors.Is(err, ErrCreationUncertain) || result.State != CreationUncertain {
			t.Fatal("invalid response accepted", err)
		}
	}
}

type createRoundTrip func(*http.Request) (*http.Response, error)

func (f createRoundTrip) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestCreationDisablesTransportReplayAndNetworkErrorsRemainUncertain(t *testing.T) {
	client, err := NewPurchaseClient(Config{APIKey: fixtureKey, ExpectedAccountPin: newCreateExpectation(t).AccountPin})
	if err != nil {
		t.Fatal(err)
	}
	var posts atomic.Int32
	client.reader.http.Transport = createRoundTrip(func(r *http.Request) (*http.Response, error) {
		if r.Method == http.MethodGet {
			return &http.Response{StatusCode: http.StatusOK, Header: http.Header{"Content-Type": []string{"application/json"}}, Body: io.NopCloser(strings.NewReader(accountBody)), Request: r}, nil
		}
		posts.Add(1)
		if r.GetBody != nil || r.Body == nil || r.ContentLength <= 0 || r.Header.Get("Idempotency-Key") != fixtureOrderKey {
			t.Error("request can be automatically replayed")
		}
		return nil, errors.New("private transport information")
	})
	result, err := client.Create(t.Context(), preparedFixture(t))
	if !errors.Is(err, ErrCreationUncertain) || result.State != CreationUncertain || posts.Load() != 1 || strings.Contains(err.Error(), "private transport") {
		t.Fatal("network failure was retried or exposed", err)
	}
}

func TestCreationDoesNotFollowRedirectOrSubmitWithUnverifiedAccount(t *testing.T) {
	var targetCalls, posts atomic.Int32
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { targetCalls.Add(1); reply(t, w, `{}`) }))
	t.Cleanup(target.Close)
	client := createFixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		posts.Add(1)
		http.Redirect(w, r, target.URL, http.StatusTemporaryRedirect)
	})
	result, err := client.Create(t.Context(), preparedFixture(t))
	if !errors.Is(err, ErrCreationUncertain) || result.State != CreationUncertain || posts.Load() != 1 || targetCalls.Load() != 0 {
		t.Fatal("redirect followed", err)
	}
	wrong := createFixtureClient(t, func(_ http.ResponseWriter, _ *http.Request) { t.Error("wrong-pin request was sent") })
	wrong.reader.accountPin = strings.Repeat("a", 64)
	result, err = wrong.Create(t.Context(), preparedFixture(t))
	if !errors.Is(err, ErrInvalid) || result.State != CreationNotSent {
		t.Fatal("wrong merchant submitted", err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	result, err = client.Create(ctx, preparedFixture(t))
	if !errors.Is(err, ErrUnavailable) || result.State != CreationNotSent || posts.Load() != 1 {
		t.Fatal("cancelled request submitted", err)
	}
	if _, err = NewPurchaseClient(Config{APIKey: fixtureKey}); !errors.Is(err, ErrInvalid) {
		t.Fatal("unenrolled purchaser allowed", err)
	}
}

func TestCreationRequiresSuccessfulFreshUpstreamAccountVerification(t *testing.T) {
	for _, mode := range []string{"changed identity", "HTTP failure"} {
		t.Run(mode, func(t *testing.T) {
			client, err := NewPurchaseClient(Config{APIKey: fixtureKey, ExpectedAccountPin: newCreateExpectation(t).AccountPin})
			if err != nil {
				t.Fatal(err)
			}
			var gets, posts atomic.Int32
			client.reader.http.Transport = createRoundTrip(func(r *http.Request) (*http.Response, error) {
				if r.Method != http.MethodGet || r.URL.Path != "/api/v2/me" {
					posts.Add(1)
					return nil, errors.New("unexpected purchase")
				}
				gets.Add(1)
				status, body := http.StatusOK, strings.Replace(accountBody, "synthetic-shop", "another-shop", 1)
				if mode == "HTTP failure" {
					status, body = http.StatusServiceUnavailable, `{"ok":false,"error":"private account failure"}`
				}
				return &http.Response{StatusCode: status, Header: http.Header{"Content-Type": []string{"application/json"}}, Body: io.NopCloser(strings.NewReader(body)), Request: r}, nil
			})
			result, err := client.Create(t.Context(), preparedFixture(t))
			want := ErrEvidence
			if mode == "HTTP failure" {
				want = ErrUnavailable
			}
			if !errors.Is(err, want) || result.State != CreationNotSent || posts.Load() != 0 || gets.Load() != 1 {
				t.Fatal("purchase sent without fresh verified merchant", err)
			}
		})
	}
}

func TestCreationUsesGiftCardPathExactQuantityAndReceipt(t *testing.T) {
	expected := newCreateExpectation(t)
	expected.Kind = GiftCard
	expected.OfferID = "code-86"
	expected.Quantity = "2"
	expected.Recipients = nil
	expected.ExpectedCost = "2.40"
	request, err := BuildCreateRequest(expected)
	if err != nil {
		t.Fatal(err)
	}
	var posts atomic.Int32
	client := createFixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		posts.Add(1)
		if r.URL.Path != "/api/v2/giftcards/order" || r.URL.RawQuery != "" || r.Header.Get("Idempotency-Key") != fixtureOrderKey {
			t.Error("wrong gift-card dispatch path")
		}
		body, readErr := io.ReadAll(r.Body)
		if readErr != nil {
			t.Error(readErr)
			return
		}
		defer clear(body)
		if string(body) != `{"category_id":"mlbb-global","card_id":"code-86","quantity":2}` {
			t.Error("wrong gift-card request body")
		}
		order := orderFixture()
		order["type"] = "giftcard"
		order["card_id"] = "code-86"
		order["quantity"] = 2
		order["amount"] = "2.40"
		delete(order, "offer_id")
		delete(order, "player_id")
		delete(order, "server_id")
		reply(t, w, jsonFixture(t, map[string]any{"ok": true, "order": order}))
	})
	result, err := client.Create(t.Context(), request)
	if err != nil || result.State != CreationAccepted || posts.Load() != 1 || result.Order.Kind != GiftCard || result.Order.OfferID != "code-86" || result.Order.Quantity != "2" || result.Bound.ActualCost != "2.40" || result.Bound.CostIncreased {
		t.Fatal("gift-card creation receipt not bound", err)
	}
	if _, err = BindOrder(expected, result.Order); !errors.Is(err, ErrEvidence) {
		t.Fatal("gift-card creation alone authorized delivery", err)
	}
}
