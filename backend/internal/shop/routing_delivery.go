package shop

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/servicecase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

// routingDeliveryView gives unselected obligations the same customer-safe shape
// as a supplier delivery. Selection/cost/merchant/input evidence stays private.
// A selected plan delegates to the existing selected-purchase view only after
// its exact permanent pointer and owner/contract have been checked.
func (s *Store) routingDeliveryView(ctx context.Context, tx *ent.Tx, row *ent.Order, out DeliveryView, admin bool) (DeliveryView, bool, error) {
	plan, err := tx.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDEQ(row.ID)).Only(ctx)
	if ent.IsNotFound(err) {
		return out, false, nil
	}
	if err != nil {
		return out, false, err
	}
	if plan.UserID != row.UserID || plan.ContractID != row.CurrentContract || plan.Data == nil || suppliers.ValidateRoutingSnapshot(*plan.Data) != nil || out.Purchase.AmountMinor != plan.Data.AmountMinor || !suppliers.Equal(suppliers.Decimal(out.Purchase.SupplierQuantity), plan.Data.Quantity) {
		return out, false, ErrConflict
	}
	selected, err := tx.SupplierPurchase.Query().Where(supplierpurchase.OrderIDEQ(row.ID)).Only(ctx)
	if err != nil && !ent.IsNotFound(err) {
		return out, false, err
	}
	if plan.SelectedPurchaseID != nil {
		if !supply.SelectedRoutingMatches(plan, selected) {
			return out, false, ErrConflict
		}
		return out, false, nil
	}
	if selected != nil {
		return out, false, ErrConflict
	}
	state := "pending"
	switch plan.State {
	case "awaiting_payment":
		state = "awaiting_payment"
	case "checking", "held":
	case "cancelled":
		state = string(row.State)
	default:
		return out, false, ErrConflict
	}
	blocked, err := tx.ServiceCase.Query().Where(servicecase.ActiveOrderIDEQ(row.ID)).Exist(ctx)
	if err != nil {
		return out, false, err
	}
	blocked = blocked || row.State != order.StateAwaitingPayment && row.State != order.StateQueued && row.State != order.StateInProgress
	out.Version, out.State, out.UpdatedAt = plan.Version, state, plan.UpdatedAt
	out.RecipientProvided = plan.InputSecretID != ""
	out.Supplier = &SupplierDeliveryView{State: state, Requested: string(plan.Data.Quantity), Delivered: "0", Testing: out.Purchase.Product.Supplier.Testing, NeedsReview: blocked || admin && plan.State == "held", Delayed: !blocked && plan.State == "held"}
	if admin {
		out.State = plan.State
	}
	return out, true, nil
}
