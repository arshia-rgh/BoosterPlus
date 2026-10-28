package fazercards

import (
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

const fixtureKey = "fc_synthetic_fixture_not_a_real_key"

func fixtureClient(t *testing.T, handler http.HandlerFunc) *Client {
	t.Helper()
	return accountFixtureClient(t, handler, true)
}

func accountFixtureClient(t *testing.T, handler http.HandlerFunc, defaultAccount bool) *Client {
	t.Helper()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.Header.Get("X-Api-Key") != fixtureKey || r.Header.Get("Authorization") != "" || strings.Contains(r.URL.String(), fixtureKey) {
			t.Error("invalid read-only credential transport")
		}
		if defaultAccount && r.URL.Path == "/api/v2/me" {
			reply(t, w, accountBody)
			return
		}
		handler(w, r)
	}))
	t.Cleanup(server.Close)
	pin, err := (Account{Login: "synthetic-shop", CreatedAt: "2026-10-26T09:12:52.230Z"}).Fingerprint()
	if err != nil {
		t.Fatal(err)
	}
	client, err := New(Config{APIKey: fixtureKey, ExpectedAccountPin: pin})
	if err != nil {
		t.Fatal(err)
	}
	client.origin = server.URL
	return client
}

func reply(t *testing.T, w http.ResponseWriter, body string) {
	t.Helper()
	w.Header().Set("Content-Type", "application/json")
	if _, err := io.WriteString(w, body); err != nil {
		t.Error(err)
	}
}

func TestFixedHostAndPrivateConfiguration(t *testing.T) {
	client, err := New(Config{APIKey: fixtureKey})
	if err != nil || client.origin != "https://api.fzr.cards" {
		t.Fatal("wrong live API origin", err)
	}
	for _, key := range []string{"", "fc_short", "not-an-api-key", fixtureKey + "\r\n", fixtureKey + " ", fixtureKey + "é", strings.Repeat("x", 1100)} {
		if _, err := New(Config{APIKey: key}); !errors.Is(err, ErrInvalid) {
			t.Fatal("accepted malformed credential")
		}
	}
}

func TestReadTransportRejectsRedirectsAndNeverRetries(t *testing.T) {
	var targetCalls, calls atomic.Int32
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { targetCalls.Add(1); reply(t, w, `{}`) }))
	t.Cleanup(target.Close)
	client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		http.Redirect(w, r, target.URL, http.StatusTemporaryRedirect)
	})
	if _, err := client.Balance(t.Context()); !errors.Is(err, ErrUnavailable) {
		t.Fatal(err)
	}
	if targetCalls.Load() != 0 || calls.Load() != 1 {
		t.Fatal("followed redirect or retried request")
	}
}

func TestReadErrorsAreBoundedAndPrivate(t *testing.T) {
	for _, row := range []struct {
		status int
		want   error
	}{{401, ErrUnauthorized}, {403, ErrUnauthorized}, {404, ErrNotFound}, {429, ErrRateLimited}, {500, ErrUnavailable}, {503, ErrUnavailable}} {
		t.Run(http.StatusText(row.status), func(t *testing.T) {
			client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) {
				w.Header().Set("Retry-After", "999999")
				w.WriteHeader(row.status)
				reply(t, w, fixtureKey+" customer-private-value")
			})
			_, err := client.Balance(t.Context())
			var failure *ReadError
			if !errors.Is(err, row.want) || !errors.As(err, &failure) || failure.RetryAfter != time.Hour || strings.Contains(err.Error(), fixtureKey) || strings.Contains(err.Error(), "customer-private") {
				t.Fatal("unsafe error", err)
			}
		})
	}
}

func TestBalanceEvidenceRequiresExactUSDAndUnambiguousJSON(t *testing.T) {
	for _, body := range []string{
		`{"ok":true,"balance":"1000.123456789012345678","currency":"USD"}`,
		`{"ok":true,"balance":"0","currency":"USD"}`,
	} {
		client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, body) })
		if _, err := client.Balance(t.Context()); err != nil {
			t.Fatal(err)
		}
	}
	for _, body := range []string{
		`{"ok":true,"balance":"1","currency":"EUR"}`,
		`{"ok":true,"balance":"-1","currency":"USD"}`,
		`{"balance":"1","currency":"USD"}`,
		`{"ok":false,"balance":"1","currency":"USD"}`,
		`{"ok":true,"balance":null,"currency":"USD"}`,
		`{"ok":true,"currency":"USD"}`,
		`{"ok":true,"balance":"1","Balance":"2","currency":"USD"}`,
		`{"ok":true,"balance":"1","currency":"USD"} {}`,
		`{"ok":true,"balance":"1","currency":"USD","extra":{"a":1,"a":2}}`,
	} {
		client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, body) })
		if _, err := client.Balance(t.Context()); !errors.Is(err, ErrEvidence) {
			t.Fatal("accepted ambiguous financial evidence", err)
		}
	}
}

func TestReadContentTypeSizeAndCancellation(t *testing.T) {
	for _, mode := range []string{"html", "large"} {
		client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) {
			if mode == "html" {
				w.Header().Set("Content-Type", "text/html")
				return
			}
			reply(t, w, `{"ok":true,"padding":"`+strings.Repeat("x", maxResponse)+`"}`)
		})
		if _, err := client.Balance(t.Context()); !errors.Is(err, ErrEvidence) {
			t.Fatal("accepted bad response", err)
		}
	}
	client := fixtureClient(t, func(_ http.ResponseWriter, _ *http.Request) { t.Error("cancelled request reached provider") })
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if _, err := client.Balance(ctx); !errors.Is(err, ErrUnavailable) {
		t.Fatal(err)
	}
}
