package fazercards

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"
)

// Synthetic fixture matching the observed native shape, never a copied live recipient/code.
func nativeOrderFixture() map[string]any {
	return map[string]any{"id": "ord-123", "kind": "topup", "category_id": "mlbb-global", "offer_id": "86-diamonds", "fields": map[string]string{"player_id": "synthetic-player", "server_id": "synthetic-zone"}, "price_usd": "1.0200", "total_usd": "1.0200", "status": "completed", "fail_reason": nil, "created_at": "2026-10-30T10:00:00Z", "completed_at": "2026-10-30T10:00:01.001Z", "status_history": []map[string]string{{"status": "created", "at": "2026-10-30T10:00:00Z"}, {"status": "completed", "at": "2026-10-30T10:00:01Z"}}}
}

func TestNativeCreationBindsOnlyExactTransportReceiptThenKnownIDGET(t *testing.T) {
	expected := newCreateExpectation(t)
	body := nativeOrderFixture()
	client := createFixtureClient(t, func(w http.ResponseWriter, _ *http.Request) {
		reply(t, w, jsonFixture(t, map[string]any{"ok": true, "order": body}))
	})
	result, err := client.Create(t.Context(), preparedFixture(t))
	if err != nil || result.State != CreationAccepted || !result.Order.MatchesCreation(expected) || result.Order.IdempotencyKey != "" || result.Order.ID != "ord-123" {
		t.Fatal("native creation did not bind", err)
	}
	observed, err := decodeOrder(json.RawMessage(jsonFixture(t, body)), expected.AccountPin, true)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = BindOrder(expected, observed); !errors.Is(err, ErrEvidence) {
		t.Fatal("unbound GET matched by recipient", err)
	}
	expected.KnownID, expected.KnownPublicID = "ord-123", "ord-123"
	bound, err := BindOrder(expected, observed)
	if err != nil || bound.ActualCost != "1.0200" || !observed.UpdatedAt.Equal(time.Date(2026, 10, 30, 10, 0, 1, 1000000, time.UTC)) {
		t.Fatal("bound native evidence lost", err)
	}
	expected.KnownPublicID = "ord-456"
	if _, err = BindOrder(expected, observed); !errors.Is(err, ErrEvidence) {
		t.Fatal("wrong known order accepted", err)
	}
	if fmt.Sprintf("%#v", observed) != "FazerCards order evidence (private)" {
		t.Fatal("recipient leaked in formatting")
	}
}

func TestNativeEvidenceRejectsMixedOrContradictoryIdentity(t *testing.T) {
	for name, change := range map[string]func(map[string]any){
		"legacy key":        func(v map[string]any) { v["idempotency_key"] = fixtureOrderKey },
		"legacy amount":     func(v map[string]any) { v["amount"] = "0.10" },
		"legacy recipient":  func(v map[string]any) { v["player_id"] = "other" },
		"wrong price":       func(v map[string]any) { v["price_usd"] = "9" },
		"missing recipient": func(v map[string]any) { delete(v, "fields") },
		"quantity":          func(v map[string]any) { v["quantity"] = 2 },
		"wrong family":      func(v map[string]any) { v["kind"] = "gamekey" },
		"status":            func(v map[string]any) { v["status"] = "processing" },
		"early time":        func(v map[string]any) { v["completed_at"] = "2025-01-01T00:00:00Z" },
	} {
		t.Run(name, func(t *testing.T) {
			body := nativeOrderFixture()
			change(body)
			if _, err := decodeOrder(json.RawMessage(jsonFixture(t, body)), newCreateExpectation(t).AccountPin, true); !errors.Is(err, ErrEvidence) {
				t.Fatal("ambiguous native evidence accepted", err)
			}
		})
	}
	for _, key := range []string{"fields", "total_usd", "price_usd", "status_history", "completed_at", "cards"} {
		body := orderFixture()
		body[key] = nil
		if _, err := decodeOrder(json.RawMessage(jsonFixture(t, body)), newCreateExpectation(t).AccountPin, true); !errors.Is(err, ErrEvidence) {
			t.Fatal("mixed legacy schema accepted", key, err)
		}
	}
}

func TestNativeVoucherIdentitySurvivesMissingDeliveryCodes(t *testing.T) {
	expected := newCreateExpectation(t)
	expected.Kind = GiftCard
	expected.Recipients = nil
	expected.OfferID = "56_diamonds"
	body := nativeOrderFixture()
	body["kind"] = "gift_card"
	body["card_id"] = "56_diamonds"
	body["quantity"] = 1
	body["price_usd_per_unit"] = "1.0200"
	for _, key := range []string{"fields", "offer_id", "price_usd"} {
		delete(body, key)
	}
	for _, cards := range []any{nil, []string{}, []string{"synthetic-private-voucher"}} {
		body["cards"] = cards
		client := createFixtureClient(t, func(w http.ResponseWriter, _ *http.Request) {
			reply(t, w, jsonFixture(t, map[string]any{"ok": true, "order": body}))
		})
		prepared, err := BuildCreateRequest(expected)
		if err != nil {
			t.Fatal(err)
		}
		result, err := client.Create(t.Context(), prepared)
		if err != nil || !result.Order.MatchesCreation(expected) || result.Order.PublicID != "ord-123" {
			t.Fatal("voucher identity discarded", err)
		}
		if _, err = BindOrder(expected, result.Order); !errors.Is(err, ErrEvidence) {
			t.Fatal("POST released voucher", err)
		}
	}
}

func TestNativeRecoveryExactKeyBodyGuardAndDeadline(t *testing.T) {
	request := preparedFixture(t)
	now := time.Date(2026, 10, 30, 12, 0, 0, 0, time.UTC)
	posts, claims := 0, 0
	client := createFixtureClient(t, func(w http.ResponseWriter, r *http.Request) {
		posts++
		if r.Header.Get("Idempotency-Key") != request.IdempotencyKey() {
			t.Error("changed key")
		}
		reply(t, w, jsonFixture(t, map[string]any{"ok": true, "order": nativeOrderFixture()}))
	})
	client.reader.now = func() time.Time { return now }
	guard := func(context.Context) error { claims++; return nil }
	result, err := client.Recover(t.Context(), request, now.Add(-time.Hour), guard)
	if err != nil || result.State != CreationAccepted || posts != 1 || claims != 1 {
		t.Fatal("recovery failed", err)
	}
	for _, started := range []time.Time{{}, now.Add(time.Second), now.Add(-RecoveryWindow), now.Add(-7 * 24 * time.Hour)} {
		if _, err = client.Recover(t.Context(), request, started, guard); err == nil || posts != 1 || claims != 1 {
			t.Fatal("expired recovery submitted", err)
		}
	}
	if _, err = client.Recover(t.Context(), request, now, func(context.Context) error { return ErrEvidence }); !errors.Is(err, ErrEvidence) || posts != 1 {
		t.Fatal("failed durable claim submitted", err)
	}
	if _, err = client.Recover(t.Context(), request, now, func(context.Context) error { now = now.Add(RecoveryWindow); return nil }); err == nil || posts != 1 {
		t.Fatal("clock crossed deadline after claim", err)
	}
}

type interruptedNativeBody struct{}

func (interruptedNativeBody) Read([]byte) (int, error) { return 0, io.ErrUnexpectedEOF }
func (interruptedNativeBody) Close() error             { return nil }

func TestNativeLostBodyIsRecoverableButMalformedBodyIsNot(t *testing.T) {
	client := createFixtureClient(t, func(w http.ResponseWriter, _ *http.Request) { reply(t, w, `{"ok":true,"order":{}}`) })
	result, err := client.Create(t.Context(), preparedFixture(t))
	if err == nil || result.Recoverable() {
		t.Fatal("malformed evidence granted recovery", err)
	}
	client.reader.http.Transport = createRoundTrip(func(r *http.Request) (*http.Response, error) {
		var body io.ReadCloser = interruptedNativeBody{}
		if r.Method == http.MethodGet {
			body = io.NopCloser(strings.NewReader(accountBody))
		}
		return &http.Response{StatusCode: http.StatusOK, Header: http.Header{"Content-Type": []string{"application/json"}}, Body: body, Request: r}, nil
	})
	result, err = client.Create(t.Context(), preparedFixture(t))
	if err == nil || !result.Recoverable() || result.State != CreationUncertain {
		t.Fatal("lost response body cannot recover", err)
	}
}
