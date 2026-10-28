package fazercards

import (
	"context"
	"maps"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// Connection identifies the fixed production integration; it is not permission
// to spend, which is independently checked by the durable worker.
func (c *PurchaseClient) Connection() suppliers.Connection { return suppliers.FazerProduction }

// MerchantID is the reviewed, non-secret account continuity pin.
func (c *PurchaseClient) MerchantID() string { return c.reader.MerchantID() }

// QuoteOffer preserves the same exact reviewed semantics as private imports.
func (c *PurchaseClient) QuoteOffer(ctx context.Context, product suppliers.Product, offer string, quantity suppliers.Decimal) (suppliers.Quote, error) {
	return c.reader.QuoteOffer(ctx, product, offer, quantity)
}

// NewOrderScan starts a read-only, bounded account-history scan.
func (c *PurchaseClient) NewOrderScan(key string, limit int) (OrderScanCursor, error) {
	return c.reader.NewOrderScan(key, limit)
}

// FindOrderPage reads exactly one page, without a POST or automatic retry.
func (c *PurchaseClient) FindOrderPage(ctx context.Context, key string, cursor OrderScanCursor) (OrderSearchPage, error) {
	return c.reader.FindOrderPage(ctx, key, cursor)
}

// Order retrieves authenticated full order evidence by its public identifier.
func (c *PurchaseClient) Order(ctx context.Context, id string) (OrderEvidence, error) {
	return c.reader.Order(ctx, id)
}

// Expectation converts a previously reviewed immutable purchase into the native
// correlation contract. It never learns identity or recipient from a response.
func Expectation(merchant string, product suppliers.Product, input suppliers.PurchaseRequest, checkedCost suppliers.Decimal) (OrderExpectation, error) {
	if product.Source == nil || input.ProductID != product.ID || input.Offer.ID != product.Source.OfferID || suppliers.ValidateQuantity(input.Offer.Quantity, input.Quantity) != nil || suppliers.ValidateFields(input.Offer.Fields, input.Values) != nil {
		return OrderExpectation{}, ErrInvalid
	}
	reviewed, err := ReviewedProduct(product, input.Offer.Fields)
	if err != nil || len(reviewed.Offers) != 1 || reviewed.Offers[0].ID != input.Offer.ID {
		return OrderExpectation{}, ErrEvidence
	}
	expected := OrderExpectation{AccountPin: merchant, IdempotencyKey: input.Reference, Kind: Kind(product.Source.Family), CategoryID: product.Source.CategoryID, OfferID: product.Source.OfferID, Quantity: input.Quantity, Recipients: maps.Clone(input.Values), ExpectedCost: checkedCost}
	if !validOrderExpectation(expected) {
		clear(expected.Recipients)
		return OrderExpectation{}, ErrInvalid
	}
	return expected, nil
}

// PrivateEvidence contains only this order's diagnostic evidence for encrypted
// staff storage. Never attach it to a customer response or an ordinary log.
func (o OrderEvidence) PrivateEvidence() any {
	return struct {
		AccountPin    string            `json:"account_pin"`
		Reference     string            `json:"idempotency_key"`
		Kind          Kind              `json:"kind"`
		CategoryID    string            `json:"category_id"`
		OfferID       string            `json:"offer_id"`
		Recipients    map[string]string `json:"recipients"`
		Quantity      suppliers.Decimal `json:"quantity"`
		Currency      string            `json:"currency"`
		ID            string            `json:"id"`
		PublicID      string            `json:"public_id"`
		Status        OrderStatus       `json:"status"`
		Amount        suppliers.Decimal `json:"charged_usd"`
		FailureReason string            `json:"failure_reason,omitempty"`
		CreatedAt     time.Time         `json:"created_at"`
		UpdatedAt     time.Time         `json:"updated_at"`
	}{o.AccountPin, o.IdempotencyKey, o.Kind, o.CategoryID, o.OfferID, maps.Clone(o.Recipients), o.Quantity, "USD", o.ID, o.PublicID, o.Status, o.Amount, o.FailureReason, o.CreatedAt, o.UpdatedAt}
}
