package supply

import (
	"context"
	"encoding/json"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// PrepareRoutingInTransaction consumes an immutable customer quote into an
// unselected obligation. Call only from the authenticated customer's serialized
// order transaction after current game, release, consent and price validation.
// It performs no network call, payment confirmation, route selection or enqueue.
// Canonical recipient values are encrypted; no supplier is selected at checkout.
func (s *Purchaser) PrepareRoutingInTransaction(ctx context.Context, tx *ent.Tx, orderID, quoteID string, values map[string]string) (*ent.SupplierRoutingPlan, error) {
	if tx == nil || s.keys == nil || !validID(orderID) || !validID(quoteID) {
		return nil, ErrInvalid
	}
	purchase, err := tx.Order.Get(ctx, orderID)
	if err != nil {
		return nil, err
	}
	if purchase.Kind != order.KindShop || purchase.State != order.StateAwaitingPayment || !validID(purchase.CurrentContract) {
		return nil, ErrConflict
	}
	contract, err := tx.OrderContract.Get(ctx, purchase.CurrentContract)
	if err != nil {
		return nil, err
	}
	if contract.OrderID != purchase.ID || contract.UserID != purchase.UserID || contract.GameID != purchase.GameID || contract.ActiveOrderID == nil || *contract.ActiveOrderID != purchase.ID || contract.PaymentState != ordercontract.PaymentStateUnissued {
		return nil, ErrConflict
	}
	quote, err := tx.SupplierRoutingQuote.Get(ctx, quoteID)
	if err != nil {
		return nil, err
	}
	now := s.now().UTC().Truncate(time.Microsecond)
	if quote.UserID != purchase.UserID || quote.ShopProductID != purchase.ShopProductID || quote.OrderID != nil || !quote.ExpiresAt.After(now) || quote.Data == nil || suppliers.ValidateRoutingSnapshot(*quote.Data) != nil || quote.Data.CapturedAt.After(now) || quote.ExpiresAt.After(quote.Data.CapturedAt.Add(2*time.Minute)) || !sameCommercial(contract, quote.Data.AmountMinor) || !routingDiscountMatches(quote) || !routingOrderSnapshotMatches(purchase, quote) {
		return nil, ErrConflict
	}
	product, err := tx.ShopProduct.Get(ctx, quote.ShopProductID)
	if err != nil {
		return nil, err
	}
	if product.GameID != purchase.GameID || quote.Data.Identity.GameID != purchase.GameID || product.State != "published" || product.CurrentRelease != quote.ReleaseID {
		return nil, ErrConflict
	}
	release, err := tx.ShopProductRelease.Get(ctx, quote.ReleaseID)
	if err != nil {
		return nil, err
	}
	if release.ProductID != product.ID || !routingCommercialMatches(contract, quote, release.Version, now) {
		return nil, ErrConflict
	}
	binding, err := tx.SupplierRoutingBinding.Get(ctx, quote.ReleaseID)
	if err != nil {
		return nil, err
	}
	if binding.ShopProductID != product.ID || binding.ReleaseID == nil || *binding.ReleaseID != quote.ReleaseID || !routingSnapshotMatches(quote.Data, binding.Data) {
		return nil, ErrConflict
	}
	if _, e := tx.SupplierBinding.Get(ctx, quote.ReleaseID); !ent.IsNotFound(e) {
		if e != nil {
			return nil, e
		}
		return nil, ErrConflict
	}
	if err = validateCanonicalInputs(*quote.Data, values); err != nil {
		return nil, err
	}
	allowed, err := s.routingQuotePermitted(ctx, tx, *quote.Data)
	if err != nil {
		return nil, err
	}
	if !allowed {
		return nil, suppliers.ErrReadOnly
	}
	exists, err := tx.SupplierPurchase.Query().Where(supplierpurchase.OrderIDEQ(purchase.ID)).Exist(ctx)
	if err != nil {
		return nil, err
	}
	if exists {
		return nil, ErrConflict
	}
	exists, err = tx.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDEQ(purchase.ID)).Exist(ctx)
	if err != nil {
		return nil, err
	}
	if exists {
		return nil, ErrConflict
	}
	id := uuid.NewString()
	secretID, err := s.seal(ctx, tx, id, purchase.UserID, "supplier_input", values, now.Add(7*24*time.Hour))
	if err != nil {
		return nil, err
	}
	plan, err := tx.SupplierRoutingPlan.Create().SetID(id).SetOrderID(purchase.ID).SetContractID(contract.ID).SetUserID(purchase.UserID).SetQuoteID(quote.ID).SetData(quote.Data).SetInputSecretID(secretID).SetNextCheck(now).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		return nil, err
	}
	if _, err = tx.SupplierRoutingQuote.UpdateOne(quote).SetOrderID(purchase.ID).Save(ctx); err != nil {
		return nil, err
	}
	if err = audit(ctx, tx, purchase.UserID, plan.ID, "routing_prepared", 1, now); err != nil {
		return nil, err
	}
	return plan, nil
}

func routingSnapshotMatches(value *suppliers.RoutingSnapshot, definition *suppliers.RoutingDefinition) bool {
	if value == nil || definition == nil || suppliers.ValidateRoutingDefinition(*definition) != nil {
		return false
	}
	captured := suppliers.RoutingDefinition{Identity: value.Identity, Fields: value.Fields, Candidates: value.Candidates, MarkupBPS: value.MarkupBPS, OverrideMinor: value.OverrideMinor}
	reviewed := *definition
	reviewed.Pricing = nil // Only public reference prices differ; accepted quotes have their own fresh cost evidence.
	a, e1 := json.Marshal(captured)
	b, e2 := json.Marshal(reviewed)
	return e1 == nil && e2 == nil && string(a) == string(b)
}

func routingDiscountMatches(quote *ent.SupplierRoutingQuote) bool {
	if quote == nil || quote.Data == nil {
		return false
	}
	if len(quote.Discount) == 0 && len(quote.Data.Discount) == 0 {
		return true
	}
	a, e1 := json.Marshal(quote.Discount)
	b, e2 := json.Marshal(quote.Data.Discount)
	return e1 == nil && e2 == nil && string(a) == string(b)
}

func routingCommercialMatches(contract *ent.OrderContract, quote *ent.SupplierRoutingQuote, revision int, now time.Time) bool {
	raw, err := json.Marshal(contract.Data)
	if err != nil {
		return false
	}
	var commercial struct {
		Revision      int            `json:"revision"`
		SubtotalMinor string         `json:"subtotal_minor"`
		ExpiresAt     time.Time      `json:"expires_at"`
		Adjustment    map[string]any `json:"price_adjustment"`
	}
	if json.Unmarshal(raw, &commercial) != nil || commercial.Revision != revision || commercial.SubtotalMinor != quote.Data.OriginalMinor || !commercial.ExpiresAt.After(now) {
		return false
	}
	if len(commercial.Adjustment) == 0 && len(quote.Discount) == 0 {
		return true
	}
	a, e1 := json.Marshal(commercial.Adjustment)
	b, e2 := json.Marshal(quote.Discount)
	return e1 == nil && e2 == nil && string(a) == string(b)
}

func routingOrderSnapshotMatches(purchase *ent.Order, quote *ent.SupplierRoutingQuote) bool {
	raw, err := json.Marshal(purchase.ShopSnapshot)
	if err != nil {
		return false
	}
	var value struct {
		ProductID        string            `json:"product_id"`
		ReleaseID        string            `json:"release_id"`
		Quantity         int               `json:"quantity"`
		AmountMinor      string            `json:"amount_minor"`
		SupplierQuantity suppliers.Decimal `json:"supplier_quantity"`
		PayableMinor     string            `json:"payable_minor"`
	}
	if json.Unmarshal(raw, &value) != nil {
		return false
	}
	return value.ProductID == quote.ShopProductID && value.ReleaseID == quote.ReleaseID && value.Quantity == 1 && value.AmountMinor == quote.Data.AmountMinor && value.PayableMinor == "" && suppliers.Equal(value.SupplierQuantity, quote.Data.Quantity)
}

func validateCanonicalInputs(value suppliers.RoutingSnapshot, values map[string]string) error {
	if suppliers.ValidateFields(value.Fields, values) != nil {
		return ErrInvalid
	}
	for _, candidate := range value.Candidates {
		mapped, err := suppliers.MapInputs(candidate.Mapping, value.Fields, values)
		clear(mapped)
		if err != nil {
			return ErrInvalid
		}
	}
	return nil
}

// Check process and saved permission without selecting a provider. Pausing a
// connection cannot grant a different merchant access to an accepted quote.
func (s *Purchaser) routingQuotePermitted(ctx context.Context, tx *ent.Tx, value suppliers.RoutingSnapshot) (bool, error) {
	available := make(map[string]bool, len(value.Observations))
	for _, observation := range value.Observations {
		available[observation.CandidateID] = observation.State == suppliers.ObservationAvailable && !observation.ObservedAt.After(s.now()) && observation.ExpiresAt.After(s.now())
	}
	for _, candidate := range value.Candidates {
		source := candidate.Mapping.Binding
		if !available[candidate.LinkID] || !s.CanPurchase(source.Connection, source.MerchantID) {
			continue
		}
		connection, err := tx.SupplierConnection.Get(ctx, string(source.Connection))
		if err != nil {
			return false, err
		}
		if connection.PurchasesEnabled && connection.MerchantID == source.MerchantID {
			return true, nil
		}
	}
	return false, nil
}
