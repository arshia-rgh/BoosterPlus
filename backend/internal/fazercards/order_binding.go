package fazercards

import (
	"encoding/hex"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// OrderExpectation is captured before dispatch, independently of the response.
// It is private immutable purchase data; it must not be populated from a found
// order, especially its recipient, native IDs or idempotency key.
type OrderExpectation struct {
	AccountPin     string
	IdempotencyKey string
	Kind           Kind
	CategoryID     string
	OfferID        string
	Quantity       suppliers.Decimal
	Recipients     map[string]string
	ExpectedCost   suppliers.Decimal
	KnownID        string
	KnownPublicID  string
}

// BoundOrder preserves the actual charge separately from expected cost. An
// unavoidable supplier price increase after our final check is PLAYORA's cost;
// it does not invalidate an otherwise exact successful order or charge the user.
// This result deliberately has no retry, no-charge or code-delivery permission.
type BoundOrder struct {
	Status        OrderStatus
	ActualCost    suppliers.Decimal
	CostIncreased bool
}

func validOrderExpectation(value OrderExpectation) bool {
	if len(value.AccountPin) != 64 || !orderKey(value.IdempotencyKey) || !sourceID(value.CategoryID) || !sourceID(value.OfferID) {
		return false
	}
	if _, err := hex.DecodeString(value.AccountPin); err != nil {
		return false
	}
	cost, err := value.ExpectedCost.Rational()
	if err != nil || cost.Sign() <= 0 {
		return false
	}
	quantity, err := value.Quantity.Rational()
	if err != nil || !quantity.IsInt() || quantity.Sign() < 1 || !quantity.Num().IsInt64() || quantity.Num().Int64() > 100 {
		return false
	}
	if value.KnownID != "" && !sourceID(value.KnownID) || value.KnownPublicID != "" && !publicOrderID(value.KnownPublicID) {
		return false
	}
	switch value.Kind {
	case TopUp:
		if !suppliers.Equal(value.Quantity, "1") || len(value.Recipients) == 0 || len(value.Recipients) > 3 {
			return false
		}
	case GiftCard:
		if len(value.Recipients) != 0 {
			return false
		}
	default:
		return false
	}
	for key, text := range value.Recipients {
		if key != "player_id" && key != "server_id" && key != "username" || !plain(text, 1, 2048) {
			return false
		}
	}
	return true
}

// BindOrder requires exact source/recipient correlation before the caller may
// consume a status. Missing server_id is not treated as a matching MLBB zone.
// Unexpected recipient fields also require review rather than being discarded.
// A failed/refund status never becomes a generic safe retry or funding failure.
func BindOrder(expected OrderExpectation, order OrderEvidence) (BoundOrder, error) {
	if !validOrderExpectation(expected) {
		return BoundOrder{}, ErrInvalid
	}
	if !order.verified || !order.fullDetail {
		return BoundOrder{}, ErrEvidence
	}
	if order.AccountPin != expected.AccountPin || !orderCorrelation(expected, order) || order.Kind != expected.Kind || order.CategoryID != expected.CategoryID || order.OfferID != expected.OfferID || !suppliers.Equal(order.Quantity, expected.Quantity) || expected.KnownID != "" && order.ID != expected.KnownID || expected.KnownPublicID != "" && order.PublicID != expected.KnownPublicID || len(order.Recipients) != len(expected.Recipients) {
		return BoundOrder{}, ErrEvidence
	}
	for key, text := range expected.Recipients {
		if order.Recipients[key] != text {
			return BoundOrder{}, ErrEvidence
		}
	}
	actual, err := order.Amount.Rational()
	if err != nil {
		return BoundOrder{}, ErrEvidence
	}
	cost, err := expected.ExpectedCost.Rational()
	if err != nil {
		return BoundOrder{}, ErrInvalid
	}
	return BoundOrder{Status: order.Status, ActualCost: order.Amount, CostIncreased: actual.Cmp(cost) > 0}, nil
}

func orderCorrelation(expected OrderExpectation, order OrderEvidence) bool {
	if !order.native {
		return order.IdempotencyKey == expected.IdempotencyKey
	}
	if order.requestKey != "" {
		return order.requestKey == expected.IdempotencyKey
	}
	// A GET cannot discover its own authority. Both IDs must have been saved
	// from this attempt's authenticated original/replayed POST response.
	return expected.KnownID != "" && expected.KnownPublicID != "" && order.ID == expected.KnownID && order.PublicID == expected.KnownPublicID
}

// MatchesCreation validates an adapter-issued receipt against independently
// persisted intent. It never interprets a GET or an echoed key as a new POST.
func (o OrderEvidence) MatchesCreation(expected OrderExpectation) bool {
	if o.fullDetail || o.requestKey != expected.IdempotencyKey || expected.KnownID != "" || expected.KnownPublicID != "" {
		return false
	}
	o.fullDetail = true
	_, err := BindOrder(expected, o)
	return err == nil
}
