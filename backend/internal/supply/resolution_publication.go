package supply

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierquote"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// AuthorizeResolutionProof checks the current supplier obligation inside the
// caller's recent-factor, assigned-staff transaction. A processing manual claim
// permanently prevents new supplier spending. This check publishes evidence
// only: it does not expose recipient values, purchase, or complete delivery.
func AuthorizeResolutionProof(ctx context.Context, tx *ent.Tx, row *ent.Order, work *ent.ShopDelivery) error {
	if row == nil || work == nil || row.Kind != order.KindShop || row.State != order.StateInProgress || work.OrderID != row.ID || work.State != "processing" || !validVersion(work.Version) {
		return ErrConflict
	}
	purchase, err := tx.SupplierPurchase.Query().Where(supplierpurchase.OrderIDEQ(row.ID)).Only(ctx)
	if ent.IsNotFound(err) {
		return authorizeUnselectedResolutionProof(ctx, tx, row)
	}
	if err != nil {
		return err
	}
	if purchase.UserID != row.UserID || purchase.ContractID != row.CurrentContract || purchase.State == "completed" {
		return ErrConflict
	}
	if err = selectedRoutingAuthority(ctx, tx, purchase); err != nil {
		return err
	}
	if err = resolutionProofLegacyQuote(ctx, tx, row, purchase); err != nil {
		return err
	}
	entry, err := tx.SupplierAttempt.Get(ctx, attemptID(purchase))
	if err != nil {
		return err
	}
	if entry.PurchaseID != purchase.ID || entry.ConnectionID != purchase.ConnectionID || !manualSafe(purchase, entry) {
		return ErrConflict
	}
	return allocatedPaymentEvidence(ctx, tx, purchase, true)
}

// Shared selection already validates its immutable quote and release above.
// Legacy supplier checkout instead owns a consumed SupplierQuote, never a
// manual-stock reservation. Bind that exact accepted source to the order too.
func resolutionProofLegacyQuote(ctx context.Context, tx *ent.Tx, row *ent.Order, purchase *ent.SupplierPurchase) error {
	shared, err := tx.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDEQ(row.ID)).Exist(ctx)
	if err != nil || shared {
		return err
	}
	quote, err := tx.SupplierQuote.Query().Where(supplierquote.OrderIDEQ(row.ID)).Only(ctx)
	if err != nil {
		return err
	}
	releaseID, ok := row.ShopSnapshot["release_id"].(string)
	if !ok || quote.Data == nil || quote.UserID != row.UserID || quote.ShopProductID != row.ShopProductID || quote.ReleaseID != releaseID || quote.AmountMinor != purchase.AmountMinor {
		return ErrConflict
	}
	accepted := quote.Data
	if accepted.Connection != suppliers.Connection(purchase.ConnectionID) || accepted.MerchantID != purchase.MerchantID || accepted.Offer.ID != purchase.OfferID || !suppliers.Equal(accepted.Quantity, suppliers.Decimal(purchase.Quantity)) || !suppliers.Equal(accepted.TotalCost, suppliers.Decimal(purchase.MaximumCost)) || !routingEqual(&accepted.Product, purchase.Product) {
		return ErrConflict
	}
	return nil
}

func authorizeUnselectedResolutionProof(ctx context.Context, tx *ent.Tx, row *ent.Order) error {
	plan, err := tx.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDEQ(row.ID)).Only(ctx)
	if err != nil {
		return err
	}
	if plan.UserID != row.UserID || plan.ContractID != row.CurrentContract || plan.State != "held" {
		return ErrConflict
	}
	selected, err := routingPlanAuthority(ctx, tx, plan)
	if err != nil {
		return err
	}
	if selected != nil {
		return ErrConflict
	}
	evidence := &ent.SupplierPurchase{OrderID: plan.OrderID, ContractID: plan.ContractID, UserID: plan.UserID, AmountMinor: plan.Data.AmountMinor}
	return allocatedPaymentEvidence(ctx, tx, evidence, true)
}
