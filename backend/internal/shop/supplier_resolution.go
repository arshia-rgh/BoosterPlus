package shop

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopdelivery"
)

// Supplier evidence is not a customer failure decision. Only a deliberate staff
// resolution supplies failed/completed manual outcomes; upstream details remain private.
func supplierCustomerState(state string) (string, bool) {
	switch state {
	case "failed", "cancelled", "retryable", "held", "unresolved", "partial":
		return "pending", true
	default:
		return state, false
	}
}

func supplierResolution(ctx context.Context, tx *ent.Tx, out DeliveryView, admin bool) (DeliveryView, error) {
	if out.Supplier == nil {
		return out, nil
	}
	if !admin {
		state, delayed := supplierCustomerState(out.Supplier.State)
		out.State, out.Supplier.State = state, state
		out.Supplier.Delayed = out.Supplier.Delayed || delayed
		out.Supplier.FailureMessage = ""
	}
	work, err := tx.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(out.OrderID)).Only(ctx)
	if ent.IsNotFound(err) {
		return out, nil
	}
	if err != nil {
		return DeliveryView{}, err
	}
	out.Note, out.ProofMessageID = work.Note, work.ProofMessageID
	out.Supplier.Resolution = work.State
	out.Supplier.CodesAvailable = false
	switch work.State {
	case "processing":
		out.State, out.Supplier.State = "pending", "pending"
		out.Supplier.Delayed = true
	case "completed":
		out.State, out.Supplier.State = "completed", "completed"
		out.Supplier.Delayed = false
		out.Supplier.NeedsReview = false
	case "failed":
		out.State, out.Supplier.State = "failed", "failed"
		out.Supplier.Delayed = false
		out.Supplier.NeedsReview = true
		out.Supplier.FailureMessage = work.Note
	default:
		return DeliveryView{}, ErrConflict
	}
	return out, nil
}
