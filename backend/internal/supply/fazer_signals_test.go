package supply

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
)

const fazerSignalFixtureSecret = "synthetic-fazer-webhook-fixture-secret-1234567890"

func fazerSignalFixtureSignature(t *testing.T, body string) string {
	t.Helper()
	mac := hmac.New(sha256.New, []byte(fazerSignalFixtureSecret))
	if _, err := mac.Write([]byte(body)); err != nil {
		t.Fatal(err)
	}
	return "sha256=" + hex.EncodeToString(mac.Sum(nil))
}

func TestFazerCallbackRouteRequiresSeparateSecretAndProtectsRawBody(t *testing.T) {
	const path = "/api/v1/webhooks/suppliers/fazercards-production"
	const body = `{"event":"manual_service.chat.message","event_id":"synthetic-event-1","timestamp":"2026-10-28T12:00:00Z","data":{"order_id":"ord-1","message_preview":"synthetic private text"}}`
	for _, enabled := range []bool{false, true} {
		// #nosec G101 -- Synthetic fixture credential used only for local webhook verification.
		cfg := fazercards.Config{APIKey: "fc_synthetic_fixture_api_key", ExpectedAccountPin: strings.Repeat("a", 64)}
		if enabled {
			cfg.WebhookSecret = fazerSignalFixtureSecret
		}
		client, err := fazercards.NewPurchaseClient(cfg)
		if err != nil {
			t.Fatal(err)
		}
		// Unknown authenticated events need no SQL or purchase-capable service.
		service := &Purchaser{fazer: client}
		mux := http.NewServeMux()
		service.RegisterCallbacks(mux)
		for _, test := range []struct {
			name, body, content, encoding, header, path string
			signatures                                  []string
			status                                      int
		}{
			{"ignored manual", body, "application/json", "", "X-Webhook-Signature", path, []string{fazerSignalFixtureSignature(t, body)}, 204},
			{"missing", body, "application/json", "", "X-Webhook-Signature", path, nil, 403},
			{"duplicate", body, "application/json", "", "X-Webhook-Signature", path, []string{fazerSignalFixtureSignature(t, body), fazerSignalFixtureSignature(t, body)}, 403},
			{"Nexus header", body, "application/json", "", "Sign", path, []string{fazerSignalFixtureSignature(t, body)}, 403},
			{"tampered", body + " ", "application/json", "", "X-Webhook-Signature", path, []string{fazerSignalFixtureSignature(t, body)}, 403},
			{"media", body, "text/plain", "", "X-Webhook-Signature", path, nil, 415},
			{"encoding", body, "application/json", "gzip", "X-Webhook-Signature", path, nil, 415},
			{"malformed", "{}", "application/json", "", "X-Webhook-Signature", path, []string{fazerSignalFixtureSignature(t, "{}")}, 422},
			{"oversized", strings.Repeat("x", 256<<10+1), "application/json", "", "X-Webhook-Signature", path, nil, 413},
			{"other environment", body, "application/json", "", "X-Webhook-Signature", "/api/v1/webhooks/suppliers/fazercards-test", nil, 404},
		} {
			t.Run(test.name, func(t *testing.T) {
				r := httptest.NewRequestWithContext(t.Context(), http.MethodPost, test.path, strings.NewReader(test.body))
				r.Header.Set("Content-Type", test.content)
				r.Header.Set("Content-Encoding", test.encoding)
				for _, signature := range test.signatures {
					r.Header.Add(test.header, signature)
				}
				w := httptest.NewRecorder()
				mux.ServeHTTP(w, r)
				want := test.status
				if !enabled {
					want = http.StatusNotFound
				}
				if w.Code != want {
					t.Fatal("callback boundary mismatch", enabled, w.Code, want)
				}
				if want != http.StatusNotFound && (w.Body.Len() != 0 || w.Header().Get("Cache-Control") != "no-store") {
					t.Fatal("callback leaked response data or became cacheable")
				}
			})
		}
	}
}
