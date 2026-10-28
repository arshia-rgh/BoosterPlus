package supply

import (
	"context"
	"encoding/json"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingquote"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func routingEqual(a, b any) bool {
	left, e1 := json.Marshal(a)
	right, e2 := json.Marshal(b)
	return e1 == nil && e2 == nil && string(left) == string(right)
}

// SelectedRoutingMatches is the permanent selection check used by reads and
// workers. A pointer alone is insufficient to expose or dispatch a purchase.
func SelectedRoutingMatches(plan *ent.SupplierRoutingPlan, row *ent.SupplierPurchase) bool {
	if plan == nil || row == nil || plan.Data == nil || suppliers.ValidateRoutingSnapshot(*plan.Data) != nil || plan.State != "selected" || plan.SelectedPurchaseID == nil || *plan.SelectedPurchaseID != row.ID || plan.Selection == nil || plan.SelectedAt == nil || plan.Selection.Reason != "lowest_available_cost" || row.OrderID != plan.OrderID || row.ContractID != plan.ContractID || row.UserID != plan.UserID || row.AmountMinor != plan.Data.AmountMinor || !suppliers.Equal(suppliers.Decimal(row.Quantity), plan.Data.Quantity) || !suppliers.Equal(suppliers.Decimal(row.MaximumCost), plan.Data.MaximumCost) {
		return false
	}
	chosen, err := routingChoice(*plan.Data, plan.Selection.Compared, *plan.SelectedAt)
	if err != nil || !routingEqual(chosen, plan.Selection.Chosen) || chosen.CandidateID != plan.Selection.CandidateID || chosen.Revision != plan.Selection.Revision {
		return false
	}
	for _, candidate := range plan.Data.Candidates {
		binding := candidate.Mapping.Binding
		if candidate.LinkID == chosen.CandidateID && candidate.Revision == chosen.Revision {
			return row.ConnectionID == string(binding.Connection) && row.MerchantID == binding.MerchantID && row.OfferID == binding.OfferID && routingEqual(row.Product, &binding.Product)
		}
	}
	return false
}

func routingPlanAuthority(ctx context.Context, tx *ent.Tx, plan *ent.SupplierRoutingPlan) (*ent.SupplierPurchase, error) {
	if plan.Data == nil || suppliers.ValidateRoutingSnapshot(*plan.Data) != nil {
		return nil, ErrConflict
	}
	quote, err := tx.SupplierRoutingQuote.Get(ctx, plan.QuoteID)
	if err != nil {
		return nil, err
	}
	if quote.UserID != plan.UserID || quote.OrderID == nil || *quote.OrderID != plan.OrderID || !routingEqual(quote.Data, plan.Data) {
		return nil, ErrConflict
	}
	purchase, err := tx.Order.Get(ctx, plan.OrderID)
	if err != nil {
		return nil, err
	}
	if purchase.UserID != plan.UserID || purchase.CurrentContract != plan.ContractID || purchase.GameID != plan.Data.Identity.GameID || !routingOrderSnapshotMatches(purchase, quote) {
		return nil, ErrConflict
	}
	binding, err := tx.SupplierRoutingBinding.Get(ctx, quote.ReleaseID)
	if err != nil {
		return nil, err
	}
	if binding.ShopProductID != quote.ShopProductID || binding.ReleaseID == nil || *binding.ReleaseID != quote.ReleaseID || !routingSnapshotMatches(plan.Data, binding.Data) {
		return nil, ErrConflict
	}
	if _, e := tx.SupplierBinding.Get(ctx, quote.ReleaseID); !ent.IsNotFound(e) {
		if e != nil {
			return nil, e
		}
		return nil, ErrConflict
	}
	row, err := tx.SupplierPurchase.Query().Where(supplierpurchase.OrderIDEQ(plan.OrderID)).Only(ctx)
	if err != nil && !ent.IsNotFound(err) {
		return nil, err
	}
	if plan.SelectedPurchaseID != nil {
		if !SelectedRoutingMatches(plan, row) {
			return nil, ErrConflict
		}
		return row, nil
	}
	if row != nil || plan.Selection != nil || plan.SelectedAt != nil || plan.State == "selected" {
		return nil, ErrConflict
	}
	return nil, nil
}

func paidRouting(ctx context.Context, tx *ent.Tx, plan *ent.SupplierRoutingPlan) error {
	return allocatedPaymentEvidence(ctx, tx, &ent.SupplierPurchase{OrderID: plan.OrderID, ContractID: plan.ContractID, UserID: plan.UserID, AmountMinor: plan.Data.AmountMinor}, false)
}

func selectedRoutingAuthority(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase) error {
	plan, err := tx.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDEQ(row.OrderID)).Only(ctx)
	if ent.IsNotFound(err) {
		exists, e := tx.SupplierRoutingQuote.Query().Where(supplierroutingquote.OrderIDEQ(row.OrderID)).Exist(ctx)
		if e != nil {
			return e
		}
		if exists {
			return ErrConflict
		}
		return nil
	}
	if err != nil {
		return err
	}
	selected, err := routingPlanAuthority(ctx, tx, plan)
	if err != nil {
		return err
	}
	if selected == nil || selected.ID != row.ID || !SelectedRoutingMatches(plan, row) {
		return ErrConflict
	}
	return nil
}

func (s *Purchaser) routingAllowed(ctx context.Context, tx *ent.Tx, candidates []suppliers.RoutingCandidate) ([]bool, error) {
	allowed := make([]bool, len(candidates))
	for i, candidate := range candidates {
		binding := candidate.Mapping.Binding
		if !s.CanPurchase(binding.Connection, binding.MerchantID) {
			continue
		}
		connection, err := tx.SupplierConnection.Get(ctx, string(binding.Connection))
		if ent.IsNotFound(err) {
			continue
		}
		if err != nil {
			return nil, err
		}
		allowed[i] = connection.PurchasesEnabled && connection.MerchantID == binding.MerchantID
	}
	return allowed, nil
}
