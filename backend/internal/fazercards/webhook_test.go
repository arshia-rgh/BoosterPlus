package fazercards

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

const webhookFixtureSecret = "synthetic-separate-webhook-secret-1234567890"
const webhookFixtureBody = `{"event":"order.status_changed","event_id":"synthetic-event-1","timestamp":"2026-10-28T12:34:56.789Z","data":{"order_id":"ord-1001","type":"topup","status":"completed","previous_status":"processing"}}`

func webhookFixtureSignature(t *testing.T, raw []byte, secret string) string {
	t.Helper()
	mac := hmac.New(sha256.New, []byte(secret))
	if _, err := mac.Write(raw); err != nil {
		t.Fatal(err)
	}
	return "sha256=" + hex.EncodeToString(mac.Sum(nil))
}

func webhookFixtureClient(t *testing.T) *PurchaseClient {
	t.Helper()
	client, err := NewPurchaseClient(Config{APIKey: fixtureKey, ExpectedAccountPin: strings.Repeat("a", 64), WebhookSecret: webhookFixtureSecret})
	if err != nil {
		t.Fatal(err)
	}
	return client
}

func TestFazerWebhookUsesSeparateSecretAndExactRawBytes(t *testing.T) {
	client := webhookFixtureClient(t)
	raw := []byte(webhookFixtureBody)
	signature := webhookFixtureSignature(t, raw, webhookFixtureSecret)
	hint, err := client.VerifyWebhook(raw, []string{signature})
	if err != nil || !hint.Recognized || hint.PublicID != "ord-1001" || hint.Kind != TopUp || hint.AccountPin != strings.Repeat("a", 64) || len(hint.Digest) != 64 {
		t.Fatal("valid native hint rejected", err)
	}
	encoded, err := json.Marshal(hint)
	if err != nil || string(encoded) != "{}" {
		t.Fatal("private hint serialized", err)
	}
	for _, test := range []struct {
		name       string
		raw        []byte
		signatures []string
	}{
		{"missing", raw, nil},
		{"duplicate", raw, []string{signature, signature}},
		{"wrong prefix", raw, []string{strings.TrimPrefix(signature, "sha256=")}},
		{"wrong case", raw, []string{strings.ToUpper(signature)}},
		{"API key is not webhook key", raw, []string{webhookFixtureSignature(t, raw, fixtureKey)}},
		{"changed whitespace", append([]byte(" "), raw...), []string{signature}},
		{"verify before parse", []byte(`{"event":`), []string{signature}},
	} {
		t.Run(test.name, func(t *testing.T) {
			if _, verifyErr := client.VerifyWebhook(test.raw, test.signatures); !errors.Is(verifyErr, suppliers.ErrSignature) {
				t.Fatal("invalid signature reached event processing", verifyErr)
			}
		})
	}
	client.reader.webhookSecret = "synthetic-rotated-webhook-secret-1234567890"
	if _, err = client.VerifyWebhook(raw, []string{signature}); !errors.Is(err, suppliers.ErrSignature) {
		t.Fatal("rotated secret still trusted", err)
	}
}

func TestFazerWebhookRejectsAmbiguousBoundedEvidence(t *testing.T) {
	client := webhookFixtureClient(t)
	for _, body := range []string{
		`null`, `[]`, `{}`, webhookFixtureBody + `{}`,
		strings.Replace(webhookFixtureBody, `"event":`, `"event":"order.created","event":`, 1),
		strings.Replace(webhookFixtureBody, `"order_id":`, `"ORDER_ID":"ord-999","order_id":`, 1),
		strings.Replace(webhookFixtureBody, `"ord-1001"`, `"1001"`, 1),
		strings.Replace(webhookFixtureBody, `"event_id":"synthetic-event-1"`, `"event_id":null`, 1),
		strings.Replace(webhookFixtureBody, `"2026-10-28T12:34:56.789Z"`, `"not-a-time"`, 1),
		strings.Replace(webhookFixtureBody, `"completed"`, `null`, 1),
		strings.Replace(webhookFixtureBody, `"processing"`, `"`+strings.Repeat("x", 65)+`"`, 1),
		strings.Replace(webhookFixtureBody, `"status":"completed"`, `"status":"completed","extra":{"x":1,"X":2}`, 1),
		webhookFixtureBody + string([]byte{255}), strings.Repeat("x", maxWebhookBody+1),
	} {
		raw := []byte(body)
		if _, err := client.VerifyWebhook(raw, []string{webhookFixtureSignature(t, raw, webhookFixtureSecret)}); !errors.Is(err, ErrEvidence) {
			t.Fatal("invalid signed evidence accepted", err)
		}
	}
}

func TestFazerWebhookUnknownManualAndLateEventsAreHintsOnly(t *testing.T) {
	client := webhookFixtureClient(t)
	for _, event := range []string{"manual_service.chat.message", "manual_service.chat.waiting_reply", "future.event"} {
		raw := []byte(strings.Replace(webhookFixtureBody, "order.status_changed", event, 1))
		hint, err := client.VerifyWebhook(raw, []string{webhookFixtureSignature(t, raw, webhookFixtureSecret)})
		if err != nil || hint.Recognized || hint.PublicID != "" {
			t.Fatal("unsupported event became a purchase signal", err)
		}
	}
	raw := []byte(strings.ReplaceAll(strings.Replace(webhookFixtureBody, "order.status_changed", "order.created", 1), "2026-10-28", "2020-10-28"))
	hint, err := client.VerifyWebhook(raw, []string{webhookFixtureSignature(t, raw, webhookFixtureSecret)})
	if err != nil || !hint.Recognized {
		t.Fatal("late authenticated hint must still request current GET", err)
	}
	for _, kind := range []string{"giftcard", "manual", "future"} {
		raw = []byte(strings.Replace(webhookFixtureBody, `"topup"`, `"`+kind+`"`, 1))
		hint, err = client.VerifyWebhook(raw, []string{webhookFixtureSignature(t, raw, webhookFixtureSecret)})
		if err != nil || hint.Recognized != (kind == "giftcard") {
			t.Fatal("family classification mismatch", err)
		}
	}
}

func TestFazerWebhookOptionalPrivateConfigurationBounds(t *testing.T) {
	for _, secret := range []string{"", "short", strings.Repeat("x", 1025), webhookFixtureSecret + "\n", webhookFixtureSecret + "é", fixtureKey, webhookFixtureSecret} {
		cfg := Config{APIKey: fixtureKey, ExpectedAccountPin: strings.Repeat("a", 64), WebhookSecret: secret}
		client, err := NewPurchaseClient(cfg)
		valid := secret == "" || secret == webhookFixtureSecret
		if (err == nil) != valid {
			t.Fatal("secret validation mismatch", err)
		}
		if valid && client.WebhookConfigured() != (secret != "") {
			t.Fatal("blank secret enabled route")
		}
		raw, marshalErr := json.Marshal(cfg)
		if marshalErr != nil || string(raw) != "{}" {
			t.Fatal("credentials serialized", marshalErr)
		}
	}
}
