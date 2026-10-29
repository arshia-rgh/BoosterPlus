package fazercards

import (
	"context"
	"encoding/json"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// OrderStatus is supplier evidence, never a customer-facing error or retry rule.
type OrderStatus string

// Supported order states follow the supplier's written reconciliation contract.
const (
	OrderCreated    OrderStatus = "created"
	OrderProcessing OrderStatus = "processing"
	OrderCompleted  OrderStatus = "completed"
	OrderFailed     OrderStatus = "failed"
	OrderRefund     OrderStatus = "refund"
)

// OrderEvidence is private authenticated evidence. Recipient values and failure
// prose must stay in encrypted staff storage, never logs or public projections.
// A completed gift-card status alone does not prove that its codes were received.
type OrderEvidence struct {
	verified       bool
	fullDetail     bool
	native         bool
	requestKey     string
	codes          []string
	AccountPin     string            `json:"-"`
	ID             string            `json:"-"`
	PublicID       string            `json:"-"`
	IdempotencyKey string            `json:"-"`
	Kind           Kind              `json:"-"`
	Status         OrderStatus       `json:"-"`
	CategoryID     string            `json:"-"`
	OfferID        string            `json:"-"`
	Amount         suppliers.Decimal `json:"-"`
	Quantity       suppliers.Decimal `json:"-"`
	Recipients     map[string]string `json:"-"`
	CreatedAt      time.Time         `json:"-"`
	UpdatedAt      time.Time         `json:"-"`
	FailureReason  string            `json:"-"`
}

type orderReference struct {
	ID       json.RawMessage `json:"id"`
	PublicID string          `json:"public_id"`
	Key      json.RawMessage `json:"idempotency_key"`
}

func publicOrderID(value string) bool {
	if len(value) < 5 || len(value) > 80 || !strings.HasPrefix(value, "ord-") {
		return false
	}
	for _, char := range value[4:] {
		if char < '0' || char > '9' {
			return false
		}
	}
	return true
}

func orderKey(value string) bool {
	if len(value) < 1 || len(value) > 255 {
		return false
	}
	for _, char := range value {
		if char < 33 || char > 126 {
			return false
		}
	}
	return true
}

func internalOrderID(raw json.RawMessage) (string, error) {
	var value string
	if len(raw) == 0 || string(raw) == "null" {
		return "", ErrEvidence
	}
	if raw[0] == '"' {
		if json.Unmarshal(raw, &value) != nil || !sourceID(value) {
			return "", ErrEvidence
		}
		return value, nil
	}
	// Internal IDs can be exact integer JSON values; never pass them through a
	// float, accept exponent notation or silently equate unrelated opaque IDs.
	value = string(raw)
	if len(value) > 80 {
		return "", ErrEvidence
	}
	for _, char := range value {
		if char < '0' || char > '9' {
			return "", ErrEvidence
		}
	}
	return value, nil
}

func decodeOrderReference(raw json.RawMessage) (orderReference, string, string, error) {
	var ref orderReference
	if len(raw) > 256<<10 || suppliers.DecodeEvidenceJSON(raw, &ref) != nil || !publicOrderID(ref.PublicID) {
		return ref, "", "", ErrEvidence
	}
	id, err := internalOrderID(ref.ID)
	if err != nil || len(ref.Key) == 0 {
		return ref, "", "", ErrEvidence
	}
	// Idempotency-Key is optional in the supplier's creation API. Unrelated
	// manual orders may legitimately have null, but our own match cannot.
	if string(ref.Key) == "null" {
		return ref, id, "", nil
	}
	var key string
	if json.Unmarshal(ref.Key, &key) != nil || !orderKey(key) {
		return ref, "", "", ErrEvidence
	}
	return ref, id, key, nil
}

func decodeOrder(raw json.RawMessage, accountPin string, fullDetail bool) (OrderEvidence, error) {
	var shape map[string]json.RawMessage
	if suppliers.DecodeEvidenceJSON(raw, &shape) != nil {
		return OrderEvidence{}, ErrEvidence
	}
	if _, native := shape["kind"]; native {
		return decodeNativeOrder(raw, accountPin, fullDetail)
	}
	for _, key := range []string{"fields", "total_usd", "price_usd", "price_usd_per_unit", "status_history", "completed_at", "cards"} {
		if _, exists := shape[key]; exists {
			return OrderEvidence{}, ErrEvidence
		}
	}
	ref, id, key, err := decodeOrderReference(raw)
	if err != nil || key == "" {
		return OrderEvidence{}, ErrEvidence
	}
	var body struct {
		Type          string            `json:"type"`
		Status        OrderStatus       `json:"status"`
		Currency      string            `json:"currency"`
		Amount        suppliers.Decimal `json:"amount"`
		Quantity      suppliers.Decimal `json:"quantity"`
		CategoryID    string            `json:"category_id"`
		OfferID       string            `json:"offer_id"`
		CardID        string            `json:"card_id"`
		CreatedAt     string            `json:"created_at"`
		UpdatedAt     string            `json:"updated_at"`
		FailureReason *string           `json:"fail_reason"`
	}
	if suppliers.DecodeEvidenceJSON(raw, &body) != nil || body.Currency != "USD" || !sourceID(body.CategoryID) {
		return OrderEvidence{}, ErrEvidence
	}
	if _, err = body.Amount.Rational(); err != nil {
		return OrderEvidence{}, ErrEvidence
	}
	quantity, err := body.Quantity.Rational()
	if err != nil || !quantity.IsInt() || quantity.Sign() <= 0 {
		return OrderEvidence{}, ErrEvidence
	}
	var kind Kind
	var offerID string
	switch body.Type {
	case "topup":
		if body.CardID != "" || !sourceID(body.OfferID) || !suppliers.Equal(body.Quantity, "1") {
			return OrderEvidence{}, ErrEvidence
		}
		kind, offerID = TopUp, body.OfferID
	case "giftcard":
		if body.OfferID != "" || !sourceID(body.CardID) || !quantity.Num().IsInt64() || quantity.Num().Int64() > 100 {
			return OrderEvidence{}, ErrEvidence
		}
		kind, offerID = GiftCard, body.CardID
	default:
		return OrderEvidence{}, ErrEvidence
	}
	switch body.Status {
	case OrderCreated, OrderProcessing, OrderCompleted:
	case OrderFailed, OrderRefund:
		if body.FailureReason == nil || !plain(*body.FailureReason, 1, 4000) {
			return OrderEvidence{}, ErrEvidence
		}
	default:
		return OrderEvidence{}, ErrEvidence
	}
	created, err := time.Parse(time.RFC3339Nano, body.CreatedAt)
	if err != nil {
		return OrderEvidence{}, ErrEvidence
	}
	updated, err := time.Parse(time.RFC3339Nano, body.UpdatedAt)
	if err != nil || updated.Before(created) {
		return OrderEvidence{}, ErrEvidence
	}
	var members map[string]json.RawMessage
	if suppliers.DecodeEvidenceJSON(raw, &members) != nil {
		return OrderEvidence{}, ErrEvidence
	}
	recipients := map[string]string{}
	for _, name := range []string{"player_id", "server_id", "username"} {
		if value, exists := members[name]; exists {
			var text string
			if json.Unmarshal(value, &text) != nil || !plain(text, 1, 2048) {
				return OrderEvidence{}, ErrEvidence
			}
			recipients[name] = text
		}
	}
	reason := ""
	if body.FailureReason != nil {
		if !plain(*body.FailureReason, 0, 4000) {
			return OrderEvidence{}, ErrEvidence
		}
		reason = *body.FailureReason
	}
	return OrderEvidence{verified: true, fullDetail: fullDetail, AccountPin: accountPin, ID: id, PublicID: ref.PublicID, IdempotencyKey: key, Kind: kind, Status: body.Status, CategoryID: body.CategoryID, OfferID: offerID, Amount: body.Amount, Quantity: body.Quantity, Recipients: recipients, CreatedAt: created, UpdatedAt: updated, FailureReason: reason}, nil
}

// Order reads only the documented public ord-<digits> path. Support also names
// an internal ID, but the current OpenAPI does not permit it as the path value.
func (c *Client) Order(ctx context.Context, publicID string) (OrderEvidence, error) {
	if !publicOrderID(publicID) {
		return OrderEvidence{}, ErrInvalid
	}
	if err := c.verifyEnrolledAccount(ctx); err != nil {
		return OrderEvidence{}, err
	}
	var body struct {
		Order json.RawMessage `json:"order"`
	}
	if err := c.read(ctx, "/orders/"+publicID, nil, &body); err != nil {
		return OrderEvidence{}, err
	}
	order, err := decodeOrder(body.Order, c.accountPin, true)
	if err != nil || order.PublicID != publicID {
		return OrderEvidence{}, ErrEvidence
	}
	return order, nil
}

type orderList struct {
	Items []json.RawMessage `json:"items"`
	Total *int              `json:"total"`
	Page  *int              `json:"page"`
	Limit *int              `json:"limit"`
}

func (c *Client) orderPage(ctx context.Context, page, limit int) (orderList, error) {
	if page < 1 || page > 10000 || limit < 1 || limit > 100 {
		return orderList{}, ErrInvalid
	}
	if err := c.verifyEnrolledAccount(ctx); err != nil {
		return orderList{}, err
	}
	var body orderList
	if err := c.read(ctx, "/orders", url.Values{"page": {strconv.Itoa(page)}, "limit": {strconv.Itoa(limit)}}, &body); err != nil {
		return orderList{}, err
	}
	if body.Items == nil || body.Total == nil || body.Page == nil || body.Limit == nil || *body.Total < 0 || *body.Total > 1000000 || *body.Page != page || *body.Limit != limit || len(body.Items) > limit {
		return orderList{}, ErrEvidence
	}
	remaining := *body.Total - (page-1)*limit
	expected := min(max(remaining, 0), limit)
	if len(body.Items) != expected {
		return orderList{}, ErrEvidence
	}
	return body, nil
}
