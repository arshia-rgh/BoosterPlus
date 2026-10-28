package supply

import (
	"context"
	"errors"
	"strings"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopdelivery"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/notifications"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// ResolutionView separates an explicit staff decision from supplier evidence.
// A manual claim permanently fences automated spending; it never makes a purchase.
type ResolutionView struct {
	State string `json:"state"`
	// Version is the ShopDelivery receipt version. Mutations use the outer
	// StaffPurchase.Version (purchase/plan), together with OrderVersion.
	Version        int    `json:"version"`
	OrderVersion   int    `json:"order_version"`
	CanClaimManual bool   `json:"can_claim_manual"`
	CanComplete    bool   `json:"can_complete"`
	CanFail        bool   `json:"can_fail"`
	Blocked        string `json:"blocked"`
	ProofMessageID string `json:"proof_message_id"`
	Note           string `json:"note"`
}

// ResolutionInput binds a staff decision to observed versions and a replay key.
type ResolutionInput struct {
	Version        int    `json:"version"`
	OrderVersion   int    `json:"order_version"`
	RequestID      string `json:"request_id"`
	Action         string `json:"action"`
	Note           string `json:"note"`
	ProofMessageID string `json:"proof_message_id"`
}

type resolutionRows struct {
	order    *ent.Order
	purchase *ent.SupplierPurchase
	plan     *ent.SupplierRoutingPlan
	work     *ent.ShopDelivery
	version  int
}

func (s *Purchaser) resolutionRows(ctx context.Context, tx *ent.Tx, id string) (out resolutionRows, err error) {
	out.order, err = tx.Order.Get(ctx, id)
	if err != nil {
		return out, err
	}
	if out.order.Kind != order.KindShop {
		return out, ErrConflict
	}
	out.purchase, err = s.retryRow(ctx, tx, id)
	if err != nil && !ent.IsNotFound(err) {
		return out, err
	}
	if out.purchase != nil {
		out.version = out.purchase.Version
		if out.purchase.UserID != out.order.UserID || out.purchase.ContractID != out.order.CurrentContract {
			return out, ErrConflict
		}
		if err = selectedRoutingAuthority(ctx, tx, out.purchase); err != nil {
			return out, err
		}
	} else {
		out.plan, err = tx.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDEQ(id)).Only(ctx)
		if err != nil {
			return out, err
		}
		if selected, e := routingPlanAuthority(ctx, tx, out.plan); e != nil {
			return out, e
		} else if selected != nil {
			return out, ErrConflict
		}
		out.version = out.plan.Version
	}
	out.work, err = tx.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(id)).Only(ctx)
	if ent.IsNotFound(err) {
		err = nil
	}
	return out, err
}

// manualSafe requires affirmative no-delivery evidence, never absence in a list,
// a timed-out lease, a supplier's generic failed label or idempotency expiry.
func manualSafe(row *ent.SupplierPurchase, entry *ent.SupplierAttempt) bool {
	if row == nil || entry == nil || row.DeliverySecretID != "" || row.Delivered != "" && row.Delivered != "0" {
		return false
	}
	if !row.PostClaimed {
		return entry.State == "prepared" || entry.State == "preflight_failed"
	}
	if row.Issue != "" || row.ConnectionID != string(suppliers.NexusProduction) && row.ConnectionID != string(suppliers.NexusSandbox) {
		return false
	}
	return (row.State == "failed" || row.State == "retryable") && (entry.State == "rejected" || entry.State == "failed") && (entry.Disposition == "terminal" || retryDisposition(entry.Disposition))
}

func (s *Purchaser) resolutionView(ctx context.Context, tx *ent.Tx, rows resolutionRows) (ResolutionView, error) {
	out := ResolutionView{OrderVersion: rows.order.Version}
	if rows.work != nil {
		out.State, out.Version, out.Note, out.ProofMessageID = rows.work.State, rows.work.Version, rows.work.Note, rows.work.ProofMessageID
	}
	if out.State == "completed" || out.State == "failed" {
		out.Blocked = "already_resolved"
		return out, nil
	}
	if rows.order.State != order.StateQueued && rows.order.State != order.StateInProgress && rows.order.State != order.StateOnHold {
		out.Blocked = "order_closed"
		return out, nil
	}
	evidence := rows.purchase
	if evidence == nil {
		evidence = &ent.SupplierPurchase{OrderID: rows.plan.OrderID, UserID: rows.plan.UserID, ContractID: rows.plan.ContractID, AmountMinor: rows.plan.Data.AmountMinor}
	}
	blocked, err := resolutionPaymentBlock(allocatedPaymentEvidence(ctx, tx, evidence, true))
	if err != nil {
		return out, err
	}
	if blocked != "" {
		out.Blocked = blocked
		return out, nil
	}
	if rows.purchase != nil && rows.purchase.LeaseUntil != nil && rows.purchase.LeaseUntil.After(s.now()) || rows.plan != nil && rows.plan.LeaseUntil != nil && rows.plan.LeaseUntil.After(s.now()) {
		out.Blocked = "checking"
		return out, nil
	}
	if rows.purchase != nil && (rows.purchase.State == "completed" || rows.purchase.Delivered != "" && rows.purchase.Delivered != "0" || rows.purchase.DeliverySecretID != "") {
		out.Blocked = "delivery_evidence_review"
		return out, nil
	}
	out.CanFail = true
	if rows.work != nil {
		out.CanComplete = rows.work.State == "processing"
		return out, nil
	}
	if rows.purchase == nil {
		out.CanClaimManual = rows.plan.State == "held"
		if !out.CanClaimManual {
			out.Blocked = "checking"
		}
		return out, nil
	}
	entry, err := s.attempt(ctx, tx, rows.purchase)
	if err != nil {
		return out, err
	}
	out.CanClaimManual = manualSafe(rows.purchase, entry)
	if !out.CanClaimManual {
		out.Blocked = "delivery_outcome_unconfirmed"
	}
	return out, nil
}

// Known payment/identity conflicts are actionable holds. A database outage or
// cancelled read must remain an error, never a successfully loaded hold view.
func resolutionPaymentBlock(err error) (string, error) {
	if errors.Is(err, ErrConflict) || errors.Is(err, identity.ErrForbidden) || ent.IsNotFound(err) {
		return "payment_or_order_hold", nil
	}
	return "", err
}

// Resolve records staff decisions only; no supplier POST or customer refund is
// performed. The unique delivery row permanently fences automated purchasing.
func (s *Purchaser) Resolve(ctx context.Context, auth *identity.Service, p *identity.Principal, id string, input ResolutionInput) error {
	if auth == nil || !validID(id) || !validVersion(input.Version) || !validVersion(input.OrderVersion) || !validID(input.RequestID) || !boundedText(input.Note, 2000) || len(strings.TrimSpace(input.Note)) < 10 || input.Action != "claim_manual" && input.Action != "complete" && input.Action != "fail" || input.Action == "complete" && !validID(input.ProofMessageID) || input.Action != "complete" && input.ProofMessageID != "" {
		return ErrInvalid
	}
	return auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		old, err := tx.OrderEvent.Get(ctx, input.RequestID)
		if err == nil {
			if old.OrderID == id && old.ActorID == current.User.ID && old.Action == resolutionAction(input.Action) && old.Message == input.Note {
				if input.Action == "complete" {
					work, e := tx.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(id)).Only(ctx)
					if e != nil {
						return e
					}
					if work.ProofMessageID != input.ProofMessageID {
						return ErrConflict
					}
				}
				return nil
			}
			return ErrConflict
		}
		if !ent.IsNotFound(err) {
			return err
		}
		rows, err := s.resolutionRows(ctx, tx, id)
		if err != nil {
			return err
		}
		if rows.version != input.Version || rows.order.Version != input.OrderVersion {
			return ErrConflict
		}
		view, err := s.resolutionView(ctx, tx, rows)
		if err != nil {
			return err
		}
		state, next := "processing", order.StateInProgress
		switch input.Action {
		case "claim_manual":
			if !view.CanClaimManual {
				return ErrConflict
			}
		case "complete":
			if !view.CanComplete {
				return ErrConflict
			}
			state, next = "completed", order.StateCompleted
			if err = resolutionProof(ctx, tx, rows.order, input.ProofMessageID); err != nil {
				return err
			}
		case "fail":
			if !view.CanFail {
				return ErrConflict
			}
			state, next = "failed", order.StateOnHold
		}
		if rows.work == nil {
			rows.work, err = tx.ShopDelivery.Create().SetOrderID(id).SetAssignedID(current.User.ID).SetState(state).SetNote(input.Note).SetProofMessageID(input.ProofMessageID).SetCreatedAt(s.now()).SetUpdatedAt(s.now()).Save(ctx)
		} else {
			rows.work, err = tx.ShopDelivery.UpdateOne(rows.work).AddVersion(1).SetAssignedID(current.User.ID).SetState(state).SetNote(input.Note).SetProofMessageID(input.ProofMessageID).SetUpdatedAt(s.now()).Save(ctx)
		}
		if err != nil {
			return err
		}
		changed, err := tx.Order.UpdateOne(rows.order).SetState(next).AddVersion(1).SetUpdatedAt(s.now()).Save(ctx)
		if err != nil {
			return err
		}
		event, err := tx.OrderEvent.Create().SetID(input.RequestID).SetOrderID(id).SetVersion(changed.Version).SetAction(resolutionAction(input.Action)).SetActorID(current.User.ID).SetActorRole(current.User.Role).SetMessage(input.Note).SetCreatedAt(s.now()).Save(ctx)
		if err != nil {
			return err
		}
		if err = notifications.Enqueue(ctx, tx, changed.UserID, id, event.ID, "order_customer", s.now()); err != nil {
			return err
		}
		return audit(ctx, tx, current.User.ID, id, "staff_resolution_"+input.Action, changed.Version, s.now())
	})
}

func resolutionAction(action string) string {
	if action == "complete" {
		return "approve_completion"
	}
	return "supplier_staff_" + action
}
