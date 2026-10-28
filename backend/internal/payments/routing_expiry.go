package payments

import (
	"context"
	"time"

	"entgo.io/ent/dialect/sql"
	"entgo.io/ent/dialect/sql/sqljson"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentallocation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// Shared selected obligations are never retired by the legacy unpaid scan.
// The only shared expiry authority is the unselected-plan proof below.
func excludeRoutingPurchaseExpiry(selector *sql.Selector) {
	plan := sql.Table(supplierroutingplan.Table)
	selector.Where(sql.And(
		sql.NotIn(selector.C(supplierpurchase.FieldOrderID), sql.Select(plan.C(supplierroutingplan.FieldOrderID)).From(plan)),
		sql.NotIn(selector.C(supplierpurchase.FieldContractID), sql.Select(plan.C(supplierroutingplan.FieldContractID)).From(plan)),
	))
}

// Shared checkout has no chosen provider or manual stock. Only an unselected,
// proven-unfunded plan may be retired; permanent plan/input history is retained.
func (s *Store) expireRoutingCheckouts(ctx context.Context, tx *ent.Tx) error {
	rows, err := tx.SupplierRoutingPlan.Query().Where(supplierroutingplan.StateEQ("awaiting_payment"), supplierroutingplan.SelectedPurchaseIDIsNil()).
		Where(func(selector *sql.Selector) {
			purchase := sql.Table(order.Table).As("routing_expiry_order")
			contract := sql.Table(ordercontract.Table).As("routing_expiry_contract")
			selector.Join(purchase).On(selector.C(supplierroutingplan.FieldOrderID), purchase.C(order.FieldID)).
				Join(contract).On(selector.C(supplierroutingplan.FieldContractID), contract.C(ordercontract.FieldID)).
				Where(sql.And(sql.ColumnsEQ(purchase.C(order.FieldCurrentContract), contract.C(ordercontract.FieldID)),
					sql.EQ(purchase.C(order.FieldState), string(order.StateAwaitingPayment)),
					sql.In(contract.C(ordercontract.FieldPaymentState), string(ordercontract.PaymentStateUnissued), string(ordercontract.PaymentStateRetired)),
					sqljson.ValueLTE(contract.C(ordercontract.FieldData), s.instant().UTC().Format(time.RFC3339), sqljson.Path("expires_at"))))
		}).Order(ent.Asc(supplierroutingplan.FieldUpdatedAt), ent.Asc(supplierroutingplan.FieldID)).Limit(50).All(ctx)
	if err != nil {
		return err
	}
	for _, plan := range rows {
		if err = s.expireRoutingCheckout(ctx, tx, plan); err != nil {
			return err
		}
	}
	return nil
}

func (s *Store) expireRoutingCheckout(ctx context.Context, tx *ent.Tx, plan *ent.SupplierRoutingPlan) error {
	// Rotate inconclusive histories without removing their permanent fence.
	if _, err := tx.SupplierRoutingPlan.UpdateOne(plan).SetUpdatedAt(s.instant()).Save(ctx); err != nil {
		return err
	}
	purchase, err := tx.Order.Get(ctx, plan.OrderID)
	if err != nil {
		return err
	}
	if plan.State != "awaiting_payment" || plan.SelectedPurchaseID != nil || plan.Selection != nil || plan.SelectedAt != nil || plan.Version < 1 || plan.Version >= maxVersion-1 || plan.Data == nil || suppliers.ValidateRoutingSnapshot(*plan.Data) != nil || purchase.Kind != order.KindShop || purchase.State != order.StateAwaitingPayment || purchase.UserID != plan.UserID || purchase.CurrentContract != plan.ContractID || plan.Data.Identity.GameID != purchase.GameID {
		return ErrConflict
	}
	if plan.LeaseOwner != "" || plan.LeaseUntil != nil {
		return nil
	}
	selected, err := tx.SupplierPurchase.Query().Where(supplierpurchase.Or(supplierpurchase.OrderIDEQ(plan.OrderID), supplierpurchase.ContractIDEQ(plan.ContractID))).Exist(ctx)
	if err != nil {
		return err
	}
	if selected {
		return ErrConflict
	}
	contract, err := tx.OrderContract.Get(ctx, plan.ContractID)
	if err != nil {
		return err
	}
	commercial, err := decode[orders.Commercial](contract.Data)
	if err != nil {
		return err
	}
	if contract.OrderID != purchase.ID || contract.UserID != purchase.UserID || contract.GameID != purchase.GameID || commercial.AmountMinor != plan.Data.AmountMinor || commercial.Currency != "USD" {
		return ErrConflict
	}
	if commercial.ExpiresAt.IsZero() || commercial.ExpiresAt.After(s.instant()) {
		return nil
	}
	safe, err := s.inventoryReservationUnfunded(ctx, tx, purchase, contract)
	if err != nil || !safe {
		return err
	}
	allocated, err := tx.PaymentAllocation.Query().Where(paymentallocation.Or(paymentallocation.OrderIDEQ(plan.OrderID), paymentallocation.ContractIDEQ(plan.ContractID))).Exist(ctx)
	if err != nil || allocated {
		return err
	}
	if _, err = tx.OrderContract.UpdateOne(contract).SetPaymentState(ordercontract.PaymentStateRetired).ClearActiveOrderID().SetCapacityHeld(false).Save(ctx); err != nil {
		return err
	}
	if _, err = tx.SupplierRoutingPlan.UpdateOne(plan).SetState("cancelled").SetIssue("checkout_expired").AddVersion(1).SetUpdatedAt(s.instant()).Save(ctx); err != nil {
		return err
	}
	if err = s.event(ctx, tx, purchase, order.StateExpired, "supplier_routing_checkout_expired", "The unpaid shop checkout expired. Start a new order for a current price. Any later funds require financial review."); err != nil {
		return err
	}
	return s.audit(ctx, tx, nil, "supplier_routing_checkout_expired", plan.ID)
}
