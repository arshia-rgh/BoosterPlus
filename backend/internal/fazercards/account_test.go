package fazercards

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
)

const accountBody = `{"ok":true,"login":"synthetic-shop","createdAt":"2026-10-26T09:12:52.230Z","plan":"trial","planExpiresAt":"2026-10-31T09:12:52.230Z","subscriptionActive":true}`

func TestReadOnlyAccountPinSurvivesPlanChangesButNotIdentityChanges(t *testing.T) {
	client := accountFixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, accountBody) }, false)
	account, err := client.Account(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	pin, err := account.Fingerprint()
	if err != nil {
		t.Fatal(err)
	}
	if err = client.VerifyAccount(t.Context(), pin); err != nil {
		t.Fatal(err)
	}
	for _, body := range []string{strings.Replace(accountBody, `"plan":"trial"`, `"plan":"gold"`, 1), strings.Replace(accountBody, "2026-10-31", "2026-11-30", 1), strings.Replace(accountBody, `"subscriptionActive":true`, `"subscriptionActive":false`, 1)} {
		client = accountFixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, body) }, false)
		if err = client.VerifyAccount(t.Context(), pin); err != nil {
			t.Fatal("plan change replaced identity", err)
		}
	}
	for _, body := range []string{strings.Replace(accountBody, "synthetic-shop", "other-shop", 1), strings.Replace(accountBody, "2026-10-26", "2026-10-25", 1), strings.Replace(accountBody, `"login":"synthetic-shop"`, `"login":null`, 1), strings.Replace(accountBody, "synthetic-shop", `bad\nlogin`, 1), strings.Replace(accountBody, "2026-10-26T09:12:52.230Z", "invalid", 1)} {
		client = accountFixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, body) }, false)
		if err = client.VerifyAccount(t.Context(), pin); !errors.Is(err, ErrEvidence) {
			t.Fatal("changed identity adopted", err)
		}
	}
}

func TestEveryCatalogOperationRequiresEnrolledAccount(t *testing.T) {
	operations := []struct {
		name string
		run  func(*Client) error
	}{
		{"categories", func(c *Client) error { _, err := c.Categories(t.Context(), TopUp); return err }},
		{"topups", func(c *Client) error { _, err := c.TopUpOffers(t.Context(), "mlbb"); return err }},
		{"codes", func(c *Client) error { _, err := c.GiftCards(t.Context(), "mlbb"); return err }},
		{"balance", func(c *Client) error { _, err := c.Balance(t.Context()); return err }},
		{"subscription", func(c *Client) error { _, err := c.Subscription(t.Context()); return err }},
	}
	for _, operation := range operations {
		t.Run(operation.name, func(t *testing.T) {
			client := accountFixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
				if r.URL.Path != "/api/v2/me" {
					t.Error("read with unverified identity")
				}
				reply(t, w, strings.Replace(accountBody, "synthetic-shop", "other-shop", 1))
			}, false)
			if err := operation.run(client); !errors.Is(err, ErrEvidence) {
				t.Fatal("accepted changed account", err)
			}
			client.accountPin = ""
			if err := operation.run(client); !errors.Is(err, ErrInvalid) {
				t.Fatal("accepted missing enrollment", err)
			}
		})
	}
}

func TestAccountPinAllowsKeyRotationAndChecksEveryOperation(t *testing.T) {
	var changed atomic.Bool
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/api/v2/me" {
			body := accountBody
			if changed.Load() {
				body = strings.Replace(body, "synthetic-shop", "other-shop", 1)
			}
			reply(t, w, body)
			return
		}
		reply(t, w, `{"ok":true,"balance":"1.00","currency":"USD"}`)
	}))
	t.Cleanup(server.Close)
	pin, err := (Account{Login: "synthetic-shop", CreatedAt: "2026-10-26T09:12:52.230Z"}).Fingerprint()
	if err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{fixtureKey, "fc_rotated_synthetic_fixture_not_a_real_key"} {
		client, createErr := New(Config{APIKey: key, ExpectedAccountPin: pin})
		if createErr != nil {
			t.Fatal(createErr)
		}
		client.origin = server.URL
		if _, err = client.Balance(t.Context()); err != nil {
			t.Fatal("key rotation changed enrolled subject", err)
		}
		changed.Store(true)
		if _, err = client.Balance(t.Context()); !errors.Is(err, ErrEvidence) {
			t.Fatal("account verification cached", err)
		}
		changed.Store(false)
	}
}

func TestSubscriptionTrialIsLiveAndRequiresExpiryEvidence(t *testing.T) {
	const body = `{"ok":true,"plan":"trial","planExpiresAt":"2026-10-31T09:12:52.230Z","subscriptionActive":true,"planAutoRenew":false,"currency":"USD"}`
	client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, body) })
	value, err := client.Subscription(t.Context())
	if err != nil || value.Plan != "trial" || !*value.Active {
		t.Fatal(err)
	}
	for _, bad := range []string{strings.Replace(body, "2026-10-31T09:12:52.230Z", "invalid", 1), strings.Replace(body, `"subscriptionActive":true,`, "", 1), strings.Replace(body, `"currency":"USD"`, `"currency":"EUR"`, 1)} {
		client = fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, bad) })
		if _, err = client.Subscription(t.Context()); !errors.Is(err, ErrEvidence) {
			t.Fatal("accepted incomplete access evidence", err)
		}
	}
}
