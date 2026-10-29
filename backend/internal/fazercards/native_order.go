package fazercards

import (
	"encoding/json"
	"maps"
	"strconv"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// Native order fields were observed in the two owner-approved live purchases.
// USD is explicit in total_usd, not inferred from the customer's payment coin.
// No reference is echoed: only the authenticated POST response can bind a new
// ID to our request. Later GETs require that previously persisted exact ID.
type nativeOrder struct {
	ID          string            `json:"id"`
	Kind        Kind              `json:"kind"`
	CategoryID  string            `json:"category_id"`
	OfferID     string            `json:"offer_id"`
	CardID      string            `json:"card_id"`
	Fields      map[string]string `json:"fields"`
	Quantity    *int              `json:"quantity"`
	Price       suppliers.Decimal `json:"price_usd"`
	UnitPrice   suppliers.Decimal `json:"price_usd_per_unit"`
	Total       suppliers.Decimal `json:"total_usd"`
	Status      OrderStatus       `json:"status"`
	Failure     *string           `json:"fail_reason"`
	Cards       []string          `json:"cards"`
	CreatedAt   string            `json:"created_at"`
	CompletedAt *string           `json:"completed_at"`
	History     []nativeStatus    `json:"status_history"`
}

type nativeStatus struct {
	Status OrderStatus `json:"status"`
	At     string      `json:"at"`
}

func decodeNativeOrder(raw json.RawMessage, pin string, detail bool) (OrderEvidence, error) {
	var body nativeOrder
	var members map[string]json.RawMessage
	if len(raw) > 256<<10 || suppliers.DecodeEvidenceJSON(raw, &body) != nil || suppliers.DecodeEvidenceJSON(raw, &members) != nil || !publicOrderID(body.ID) || !sourceID(body.CategoryID) {
		return OrderEvidence{}, ErrEvidence
	}
	// Never mix the earlier reference-echo contract with native fields or
	// silently pick one of two conflicting representations of a recipient.
	for _, key := range []string{"public_id", "idempotency_key", "type", "currency", "amount", "updated_at", "player_id", "server_id", "username"} {
		if _, exists := members[key]; exists {
			return OrderEvidence{}, ErrEvidence
		}
	}
	if _, ok := members["fail_reason"]; !ok {
		return OrderEvidence{}, ErrEvidence
	}
	if _, ok := members["completed_at"]; !ok {
		return OrderEvidence{}, ErrEvidence
	}
	quantity, offer, err := nativeProduct(body, members)
	if err != nil {
		return OrderEvidence{}, err
	}
	created, updated, err := nativeTimes(body)
	if err != nil {
		return OrderEvidence{}, err
	}
	reason := ""
	if body.Failure != nil {
		if !plain(*body.Failure, 0, 4000) {
			return OrderEvidence{}, ErrEvidence
		}
		reason = *body.Failure
	}
	if (body.Status == OrderFailed || body.Status == OrderRefund) && reason == "" {
		return OrderEvidence{}, ErrEvidence
	}
	return OrderEvidence{verified: true, fullDetail: detail, native: true, AccountPin: pin, ID: body.ID, PublicID: body.ID, Kind: body.Kind, Status: body.Status, CategoryID: body.CategoryID, OfferID: offer, Amount: body.Total, Quantity: quantity, Recipients: maps.Clone(body.Fields), CreatedAt: created, UpdatedAt: updated, FailureReason: reason, codes: append([]string(nil), body.Cards...)}, nil
}

func nativeProduct(body nativeOrder, members map[string]json.RawMessage) (suppliers.Decimal, string, error) {
	total, err := body.Total.Rational()
	if err != nil || total.Sign() <= 0 {
		return "", "", ErrEvidence
	}
	switch body.Kind {
	case TopUp:
		if !sourceID(body.OfferID) || body.CardID != "" || body.UnitPrice != "" || body.Quantity != nil && *body.Quantity != 1 || len(body.Fields) < 1 || len(body.Fields) > 3 {
			return "", "", ErrEvidence
		}
		if _, present := members["cards"]; present || !suppliers.Equal(body.Price, body.Total) {
			return "", "", ErrEvidence
		}
		for key, value := range body.Fields {
			if key != "player_id" && key != "server_id" && key != "username" || !plain(value, 1, 2048) {
				return "", "", ErrEvidence
			}
		}
		return "1", body.OfferID, nil
	case GiftCard:
		if !sourceID(body.CardID) || body.OfferID != "" || body.Price != "" || body.Quantity == nil || *body.Quantity < 1 || *body.Quantity > 100 {
			return "", "", ErrEvidence
		}
		if _, present := members["fields"]; present {
			return "", "", ErrEvidence
		}
		unit, e := body.UnitPrice.Rational()
		if e != nil || unit.Sign() <= 0 {
			return "", "", ErrEvidence
		}
		quantity := suppliers.Decimal(strconv.Itoa(*body.Quantity))
		count, e := quantity.Rational()
		if e != nil || unit.Mul(unit, count).Cmp(total) != 0 || len(body.Cards) > *body.Quantity {
			return "", "", ErrEvidence
		}
		seen := map[string]bool{}
		for _, code := range body.Cards {
			if !plain(code, 1, 4096) || seen[code] {
				return "", "", ErrEvidence
			}
			seen[code] = true
		}
		return quantity, body.CardID, nil
	default:
		return "", "", ErrEvidence
	}
}

func nativeTimes(body nativeOrder) (time.Time, time.Time, error) {
	created, err := time.Parse(time.RFC3339Nano, body.CreatedAt)
	if err != nil || len(body.History) < 1 || len(body.History) > 100 {
		return time.Time{}, time.Time{}, ErrEvidence
	}
	last, terminal := created, false
	var status OrderStatus
	for _, item := range body.History {
		at, e := time.Parse(time.RFC3339Nano, item.At)
		if e != nil || at.Before(last) || terminal && item.Status != status && (status != OrderFailed || item.Status != OrderRefund) {
			return time.Time{}, time.Time{}, ErrEvidence
		}
		switch item.Status {
		case OrderCreated, OrderProcessing:
		case OrderCompleted, OrderFailed, OrderRefund:
			terminal = true
		default:
			return time.Time{}, time.Time{}, ErrEvidence
		}
		status, last = item.Status, at
	}
	if status != body.Status {
		return time.Time{}, time.Time{}, ErrEvidence
	}
	if body.CompletedAt != nil {
		completed, e := time.Parse(time.RFC3339Nano, *body.CompletedAt)
		if e != nil || !terminal || completed.Before(created) {
			return time.Time{}, time.Time{}, ErrEvidence
		}
		if completed.After(last) {
			last = completed
		}
	} else if body.Status == OrderCompleted {
		return time.Time{}, time.Time{}, ErrEvidence
	}
	return created, last, nil
}

// String and GoString protect recipients and codes in incidental diagnostics.
func (o OrderEvidence) String() string { return "FazerCards order evidence (private)" }

// GoString protects formatted Go values as well as ordinary strings.
func (o OrderEvidence) GoString() string { return o.String() }
