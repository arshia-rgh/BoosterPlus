package fazercards

import (
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
)

const fixtureOrderKey = "playora-synthetic-attempt-1"

func orderFixture() map[string]any {
	return map[string]any{"id": "9007199254740993", "public_id": "ord-123", "idempotency_key": fixtureOrderKey, "type": "topup", "status": "completed", "currency": "USD", "amount": "1.234567890123456789", "category_id": "mlbb-global", "offer_id": "86-diamonds", "quantity": 1, "player_id": "synthetic-player", "server_id": "synthetic-zone", "created_at": "2026-10-26T10:00:00Z", "updated_at": "2026-10-26T10:01:00Z"}
}

func jsonFixture(t *testing.T, value any) string {
	t.Helper()
	raw, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	return string(raw)
}

func TestReadOrderUsesDocumentedPublicIDAndPreservesExactPrivateEvidence(t *testing.T) {
	var calls atomic.Int32
	client := fixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		calls.Add(1)
		if r.URL.Path != "/api/v2/orders/ord-123" || r.URL.RawQuery != "" {
			t.Error("wrong order path")
		}
		reply(t, w, jsonFixture(t, map[string]any{"ok": true, "order": orderFixture()}))
	})
	order, err := client.Order(t.Context(), "ord-123")
	if err != nil || order.ID != "9007199254740993" || order.Amount != "1.234567890123456789" || order.Recipients["server_id"] != "synthetic-zone" || order.Status != OrderCompleted {
		t.Fatal("lost exact evidence", err)
	}
	if jsonFixture(t, order) != "{}" {
		t.Fatal("private order can leak through default JSON projection")
	}
	for _, bad := range []string{"123", "../orders", "ord-123?key=private", "ord-", "ord-1/2", "ORD-123", "ord-1.2", "ord-1\n"} {
		if _, err = client.Order(t.Context(), bad); !errors.Is(err, ErrInvalid) {
			t.Fatal("accepted unsafe path", err)
		}
	}
	if calls.Load() != 1 {
		t.Fatal("invalid identifier reached provider")
	}
}

func TestReadOrderRejectsIncompleteConflictingOrUnknownEvidence(t *testing.T) {
	changes := map[string]func(map[string]any){
		"wrong public ID":        func(v map[string]any) { v["public_id"] = "ord-456" },
		"missing key":            func(v map[string]any) { delete(v, "idempotency_key") },
		"null key":               func(v map[string]any) { v["idempotency_key"] = nil },
		"numeric key":            func(v map[string]any) { v["idempotency_key"] = 123 },
		"missing amount":         func(v map[string]any) { delete(v, "amount") },
		"wrong currency":         func(v map[string]any) { v["currency"] = "EUR" },
		"missing quantity":       func(v map[string]any) { delete(v, "quantity") },
		"fractional quantity":    func(v map[string]any) { v["quantity"] = "1.5" },
		"multiple topups":        func(v map[string]any) { v["quantity"] = 2 },
		"unknown status":         func(v map[string]any) { v["status"] = "success" },
		"missing failure reason": func(v map[string]any) { v["status"] = "failed" },
		"unknown family":         func(v map[string]any) { v["type"] = "steam_topup" },
		"conflicting family":     func(v map[string]any) { v["card_id"] = "code-1" },
		"nonstring recipient":    func(v map[string]any) { v["server_id"] = 999 },
		"null recipient":         func(v map[string]any) { v["server_id"] = nil },
		"empty recipient":        func(v map[string]any) { v["server_id"] = "" },
		"missing time":           func(v map[string]any) { delete(v, "created_at") },
		"reverse time":           func(v map[string]any) { v["updated_at"] = "2026-10-25T10:00:00Z" },
	}
	for name, change := range changes {
		t.Run(name, func(t *testing.T) {
			body := orderFixture()
			change(body)
			client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) {
				reply(t, w, jsonFixture(t, map[string]any{"ok": true, "order": body}))
			})
			if _, err := client.Order(t.Context(), "ord-123"); !errors.Is(err, ErrEvidence) {
				t.Fatal("accepted invalid order", err)
			}
		})
	}
}

func TestReadOrderAcceptsConfirmedStatusVocabularyWithoutInferringRetry(t *testing.T) {
	for _, status := range []OrderStatus{OrderCreated, OrderProcessing, OrderCompleted, OrderFailed, OrderRefund} {
		body := orderFixture()
		body["status"] = status
		if status == OrderFailed || status == OrderRefund {
			body["fail_reason"] = "Synthetic region rejection, private provider prose"
		}
		client := fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) {
			reply(t, w, jsonFixture(t, map[string]any{"ok": true, "order": body}))
		})
		value, err := client.Order(t.Context(), "ord-123")
		if err != nil || value.Status != status {
			t.Fatal(err)
		}
		if strings.Contains(jsonFixture(t, value), "private") {
			t.Fatal("failure reason leaked")
		}
	}
}

func TestOrderReadsRequireFreshMerchantIdentityAndStrictResponseJSON(t *testing.T) {
	client := accountFixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/v2/me" {
			t.Error("order read with wrong merchant")
		}
		reply(t, w, strings.Replace(accountBody, "synthetic-shop", "wrong-shop", 1))
	}, false)
	if _, err := client.Order(t.Context(), "ord-123"); !errors.Is(err, ErrEvidence) {
		t.Fatal(err)
	}
	for _, body := range []string{
		`{"ok":true,"order":{"id":"1","ID":"2"}}`,
		`{"ok":true,"order":null}`,
		`{"ok":true,"order":{}}`,
		`{"ok":true,"order":{},"Order":{}}`,
		`{"ok":true,"order":{}} {}`,
	} {
		client = fixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, body) })
		if _, err := client.Order(t.Context(), "ord-123"); !errors.Is(err, ErrEvidence) {
			t.Fatal(err)
		}
	}
}
