package supply

import (
	"context"
	"math/big"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// ProcurementView is only exposed by the authenticated staff purchase endpoint.
// It contains no recipient values and never appears in a customer projection.
type ProcurementView struct {
	Stage       string     `json:"stage"`
	OfferID     string     `json:"offer_id,omitempty"`
	SelectedAt  *time.Time `json:"selected_at,omitempty"`
	CeilingUSD  string     `json:"ceiling_usd,omitempty"`
	ActualUSD   string     `json:"actual_usd,omitempty"`
	VarianceUSD string     `json:"variance_usd,omitempty"`
}

func (s *Purchaser) procurementView(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase) (*ProcurementView, error) {
	view := &ProcurementView{Stage: "selected", OfferID: row.OfferID, CeilingUSD: row.MaximumCost, ActualUSD: row.ActualCost}
	plan, err := tx.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDEQ(row.OrderID)).Only(ctx)
	if err != nil && !ent.IsNotFound(err) {
		return nil, err
	}
	if err == nil {
		if !SelectedRoutingMatches(plan, row) {
			return nil, ErrConflict
		}
		view.SelectedAt = plan.SelectedAt
	}
	if row.ActualCost != "" {
		actual, e1 := suppliers.Decimal(row.ActualCost).Rational()
		ceiling, e2 := suppliers.Decimal(row.MaximumCost).Rational()
		if e1 != nil || e2 != nil {
			return nil, ErrConflict
		}
		// Decimal mantissas and exponents permit up to 36 places; no float conversion or
		// customer price mutation is involved in this private comparison.
		value := new(big.Rat).Sub(actual, ceiling).FloatString(36)
		view.VarianceUSD = strings.TrimRight(strings.TrimRight(value, "0"), ".")
		if view.VarianceUSD == "-0" || view.VarianceUSD == "" {
			view.VarianceUSD = "0"
		}
	}
	return view, nil
}

func (s *Purchaser) unselectedStaffPurchase(ctx context.Context, tx *ent.Tx, orderID string, out *StaffPurchase) error {
	plan, err := tx.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDEQ(orderID)).Only(ctx)
	if err != nil {
		return err
	}
	if plan.SelectedPurchaseID != nil {
		return ErrConflict
	}
	if _, err = routingPlanAuthority(ctx, tx, plan); err != nil {
		return err
	}
	*out = StaffPurchase{Version: plan.Version, State: plan.State, RetryBlocked: "checking", Attempts: []AttemptView{}, Procurement: &ProcurementView{Stage: plan.State}}
	return nil
}
