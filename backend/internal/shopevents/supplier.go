package shopevents

import (
	"context"
	"encoding/json"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/paymentallocation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

// supplierOrder recognizes only a persisted binding, never a client-supplied
// flag or a queue hint. Legacy manually fulfilled shops retain their stock path.
func supplierOrder(ctx context.Context, tx *ent.Tx, purchase *ent.Order) (bool, error) {
	row, plan, err := supplierObligation(ctx, tx, purchase)
	return row != nil || plan != nil, err
}

// A shared plan is a permanent order fence, including before source selection.
// It can never coexist with a stray legacy purchase or be inferred from a draft.
func supplierObligation(ctx context.Context, tx *ent.Tx, purchase *ent.Order) (*ent.SupplierPurchase, *ent.SupplierRoutingPlan, error) {
	row, err := tx.SupplierPurchase.Query().Where(supplierpurchase.Or(supplierpurchase.OrderIDEQ(purchase.ID), supplierpurchase.ContractIDEQ(purchase.CurrentContract))).Only(ctx)
	if err != nil && !ent.IsNotFound(err) {
		return nil, nil, err
	}
	plan, err := tx.SupplierRoutingPlan.Query().Where(supplierroutingplan.Or(supplierroutingplan.OrderIDEQ(purchase.ID), supplierroutingplan.ContractIDEQ(purchase.CurrentContract))).Only(ctx)
	if err != nil && !ent.IsNotFound(err) {
		return nil, nil, err
	}
	if row == nil && plan == nil {
		return nil, nil, nil
	}
	if purchase.Kind != order.KindShop || row != nil && (row.OrderID != purchase.ID || row.UserID != purchase.UserID || row.ContractID != purchase.CurrentContract) {
		return nil, nil, ErrConflict
	}
	if plan == nil {
		return row, nil, nil
	}
	if plan.OrderID != purchase.ID || plan.UserID != purchase.UserID || plan.ContractID != purchase.CurrentContract || plan.Data == nil || plan.Data.Identity.GameID != purchase.GameID || suppliers.ValidateRoutingSnapshot(*plan.Data) != nil || plan.Version < 1 || plan.Version >= 2147483645 {
		return nil, nil, ErrConflict
	}
	contract, err := tx.OrderContract.Get(ctx, plan.ContractID)
	if err != nil {
		return nil, nil, err
	}
	if !supplierCommercialMatches(contract, purchase, plan.Data.AmountMinor) {
		return nil, nil, ErrConflict
	}
	if plan.SelectedPurchaseID == nil {
		if row != nil || plan.Selection != nil || plan.SelectedAt != nil || plan.State == "selected" {
			return nil, nil, ErrConflict
		}
	} else if !supply.SelectedRoutingMatches(plan, row) {
		return nil, nil, ErrConflict
	}
	return row, plan, nil
}

func supplierCommercialMatches(contract *ent.OrderContract, purchase *ent.Order, amount string) bool {
	if contract.OrderID != purchase.ID || contract.UserID != purchase.UserID || contract.GameID != purchase.GameID {
		return false
	}
	raw, err := json.Marshal(contract.Data)
	if err != nil {
		return false
	}
	var value struct {
		AmountMinor string `json:"amount_minor"`
		Currency    string `json:"currency"`
	}
	return json.Unmarshal(raw, &value) == nil && value.AmountMinor == amount && value.Currency == "USD"
}

// ScheduleSupplier runs inside the payment allocation transaction, after the
// contract is settled and the order is queued. Dispatch rechecks every fact.
func ScheduleSupplier(ctx context.Context, tx *ent.Tx, purchase *ent.Order) error {
	if purchase.Kind != order.KindShop {
		return nil
	}
	latest, err := tx.Order.Get(ctx, purchase.ID)
	if err != nil {
		return err
	}
	row, plan, err := supplierObligation(ctx, tx, latest)
	if err != nil {
		return err
	}
	if row == nil && plan == nil {
		return nil
	}
	if latest.State != order.StateQueued {
		return nil
	}
	contract, err := tx.OrderContract.Get(ctx, latest.CurrentContract)
	if err != nil {
		return err
	}
	allocation, err := tx.PaymentAllocation.Query().Where(paymentallocation.ContractIDEQ(contract.ID), paymentallocation.OrderIDEQ(latest.ID)).Only(ctx)
	if err != nil {
		return err
	}
	receipt, err := tx.PaymentReceipt.Get(ctx, allocation.ReceiptID)
	if err != nil {
		return err
	}
	var amount string
	if row != nil {
		amount = row.AmountMinor
	} else {
		amount = plan.Data.AmountMinor
	}
	if !supplierCommercialMatches(contract, latest, amount) || contract.ActiveOrderID == nil || *contract.ActiveOrderID != latest.ID || contract.PaymentState != ordercontract.PaymentStateSettled || receipt.State != "confirmed" || receipt.UserID != latest.UserID || receipt.OrderID != latest.ID || allocation.AmountMinor != amount || allocation.Currency != "USD" {
		return ErrConflict
	}
	if row == nil {
		if plan.State != "awaiting_payment" {
			return nil
		}
		payload, e := json.Marshal(map[string]string{"plan_id": plan.ID})
		if e != nil {
			return e
		}
		_, e = jobs.EnqueueEntTx(ctx, tx, "supplier.route", "supplier-route-paid:"+plan.ID, payload)
		return e
	}
	payload, err := json.Marshal(map[string]string{"purchase_id": row.ID})
	if err != nil {
		return err
	}
	_, err = jobs.EnqueueEntTx(ctx, tx, "supplier.dispatch", "supplier-paid:"+row.ID, payload)
	return err
}
