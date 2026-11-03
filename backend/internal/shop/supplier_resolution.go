package shop

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopdelivery"
)

// Supplier evidence is not a customer failure decision. Only a deliberate staff
// resolution supplies failed/completed manual outcomes; upstream details remain private.
// Customers see only awaiting payment, processing ("pending", optionally
// delayed) or a verified completion; every internal state maps onto these.
func supplierCustomerState(state string) (string, bool) {
	switch state {
	case "awaiting_payment", "completed":
		return state, false
	case "checking", "sending", "pending":
		return "pending", false
	default:
		return "pending", true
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
		if state != "completed" {
			out.Supplier.Delivered = "" // Partial supplier progress is staff evidence.
		}
	}
	work, err := tx.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(out.OrderID)).Only(ctx)
	if ent.IsNotFound(err) {
		return out, nil
	}
	if err != nil {
		return DeliveryView{}, err
	}
	// The internal note never reaches the customer; only the staff-approved
	// customer message does.
	out.Note, out.ProofMessageID = work.CustomerMessage, work.ProofMessageID
	if admin {
		out.Note = work.Note
	} else {
		out.ProofMessageID = ""
	}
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
		if !admin {
			out.Supplier.Delivered = out.Supplier.Requested
		}
	case "failed":
		out.State, out.Supplier.State = "failed", "failed"
		out.Supplier.Delayed = false
		out.Supplier.NeedsReview = true
		out.Supplier.FailureMessage = work.CustomerMessage
	default:
		return DeliveryView{}, ErrConflict
	}
	if !admin && work.State != "failed" {
		out.Supplier.Resolution = ""
		out.Note = ""
	}
	return out, nil
}
