package fazercards

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

const maxWebhookBody = 256 << 10

// WebhookHint is only a signed request to reread an already known native order.
// Status, delivery data, recipient values and raw bodies are never retained.
type WebhookHint struct {
	AccountPin string `json:"-"`
	PublicID   string `json:"-"`
	Kind       Kind   `json:"-"`
	Digest     string `json:"-"`
	Recognized bool   `json:"-"`
}

func validWebhookSecret(value string) bool {
	if value == "" {
		return true
	}
	if len(value) < 32 || len(value) > 1024 {
		return false
	}
	for _, char := range value {
		if char < 33 || char > 126 {
			return false
		}
	}
	return true
}

// WebhookConfigured is independent of the purchase switch. Existing purchases
// still need read-only reconciliation while new creation is disabled.
func (c *PurchaseClient) WebhookConfigured() bool {
	return c != nil && c.reader != nil && c.reader.accountPin != "" && c.reader.webhookSecret != ""
}

// VerifyWebhook authenticates exact request bytes with the separate generated
// secret before parsing any event. Late/replayed hints cannot advance delivery:
// their only use is a deduplicated authenticated GET of an existing local order.
func (c *PurchaseClient) VerifyWebhook(raw []byte, signatures []string) (WebhookHint, error) {
	if !c.WebhookConfigured() || len(signatures) != 1 || len(signatures[0]) != len("sha256=")+sha256.Size*2 {
		return WebhookHint{}, suppliers.ErrSignature
	}
	if len(raw) == 0 || len(raw) > maxWebhookBody {
		return WebhookHint{}, ErrEvidence
	}
	mac := hmac.New(sha256.New, []byte(c.reader.webhookSecret))
	if _, err := mac.Write(raw); err != nil {
		return WebhookHint{}, suppliers.ErrSignature
	}
	expected := "sha256=" + hex.EncodeToString(mac.Sum(nil))
	if !hmac.Equal([]byte(signatures[0]), []byte(expected)) {
		return WebhookHint{}, suppliers.ErrSignature
	}
	var payload struct {
		Event     string          `json:"event"`
		EventID   string          `json:"event_id"`
		Timestamp string          `json:"timestamp"`
		Data      json.RawMessage `json:"data"`
	}
	if suppliers.DecodeEvidenceJSON(raw, &payload) != nil {
		return WebhookHint{}, ErrEvidence
	}
	defer clear(payload.Data)
	if !plain(payload.Event, 1, 128) || !sourceID(payload.EventID) || len(payload.EventID) > 128 {
		return WebhookHint{}, ErrEvidence
	}
	at, err := time.Parse(time.RFC3339Nano, payload.Timestamp)
	if err != nil || at.IsZero() {
		return WebhookHint{}, ErrEvidence
	}
	hint := WebhookHint{AccountPin: c.reader.accountPin}
	digest := sha256.Sum256(raw)
	hint.Digest = hex.EncodeToString(digest[:])
	if payload.Event != "order.created" && payload.Event != "order.status_changed" {
		return hint, nil
	}
	var data struct {
		OrderID        string `json:"order_id"`
		Type           string `json:"type"`
		Status         string `json:"status"`
		PreviousStatus string `json:"previous_status"`
	}
	if suppliers.DecodeEvidenceJSON(payload.Data, &data) != nil || !publicOrderID(data.OrderID) || !plain(data.Type, 1, 32) || !plain(data.Status, 1, 64) || !plain(data.PreviousStatus, 0, 64) {
		return WebhookHint{}, ErrEvidence
	}
	switch data.Type {
	case "topup":
		hint.Kind = TopUp
	case "giftcard":
		hint.Kind = GiftCard
	default:
		return hint, nil
	}
	hint.PublicID, hint.Recognized = data.OrderID, true
	return hint, nil
}
