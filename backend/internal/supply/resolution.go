package supply

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopdelivery"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/notifications"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownerevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletrefund"
)

// ResolutionView separates an explicit staff decision from supplier evidence.
// A manual claim permanently fences automated spending; it never makes a purchase.
type ResolutionView struct {
	WalletRefund *walletrefund.ShopDecision `json:"wallet_refund,omitempty"`
	State        string                     `json:"state"`
	// Version is the ShopDelivery receipt version. Mutations use the outer
	// StaffPurchase.Version (purchase/plan), together with OrderVersion.
	Version        int    `json:"version"`
	OrderVersion   int    `json:"order_version"`
	CanClaimManual bool   `json:"can_claim_manual"`
	CanComplete    bool   `json:"can_complete"`
	CanFail        bool   `json:"can_fail"`
	Blocked        string `json:"blocked"`
	ProofMessageID string `json:"proof_message_id"`
	// Note is staff-only. CustomerMessage is the only resolution text the
	// customer sees (the required reason for a failed delivery).
	Note            string `json:"note"`
	CustomerMessage string `json:"customer_message"`
	// UncertainOutcome means a purchase request was sent and the supplier may
	// still deliver; failing the order needs explicit acknowledgement.
	UncertainOutcome bool `json:"uncertain_outcome"`
}

// ResolutionInput binds a staff decision to observed versions and a replay key.
// No action creates a supplier purchase or charge. Only an explicitly reviewed
// failure refund credits the customer's original wallet funding sources.
type ResolutionInput struct {
	RefundMinor      string `json:"refund_minor,omitempty"`
	RefundToken      string `json:"refund_token,omitempty"`
	Version          int    `json:"version"`
	OrderVersion     int    `json:"order_version"`
	RequestID        string `json:"request_id"`
	Action           string `json:"action"`
	Note             string `json:"note"`
	CustomerMessage  string `json:"customer_message"`
	ConfirmDelivered bool   `json:"confirm_delivered"`
	Refund           bool   `json:"refund"`
	AcceptUncertain  bool   `json:"accept_uncertain"`
	ProofMessageID   string `json:"proof_message_id"`
}

// Fixed customer wording for staff actions other than a failure reason.
const (
	customerManualMessage   = "Your delivery is processing. You don’t need to pay or order again."
	customerCompleteMessage = "Your delivery is complete."
)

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
		return row.CreateClaimedAt == nil && (entry.State == "prepared" || entry.State == "preflight_failed")
	}
	if row.Issue == "create_not_sent" && row.ProviderID == nil && row.ProviderStatus == "" {
		return true // The single request was provably never sent.
	}
	if row.Issue != "" || row.ConnectionID != string(suppliers.NexusProduction) && row.ConnectionID != string(suppliers.NexusSandbox) {
		return false
	}
	return (row.State == "failed" || row.State == "retryable") && (entry.State == "rejected" || entry.State == "failed") && (entry.Disposition == "terminal" || retryDisposition(entry.Disposition))
}

func (s *Purchaser) resolutionView(ctx context.Context, tx *ent.Tx, rows resolutionRows) (ResolutionView, error) {
	out := ResolutionView{OrderVersion: rows.order.Version}
	if rows.work != nil {
		out.State, out.Version, out.Note, out.CustomerMessage, out.ProofMessageID = rows.work.State, rows.work.Version, rows.work.Note, rows.work.CustomerMessage, rows.work.ProofMessageID
	}
	if out.State != "completed" && rows.order.State != order.StateAwaitingPayment {
		quote, e := walletrefund.ShopQuote(ctx, tx, rows.order)
		if e != nil {
			return out, e
		}
		out.WalletRefund = quote
	}
	if out.State == "completed" || out.State == "failed" {
		out.Blocked = "already_resolved"
		return out, nil
	}
	switch rows.order.State {
	case order.StateQueued, order.StateInProgress, order.StateOnHold:
	case order.StateCompleted:
		out.Blocked = "order_completed"
		return out, nil
	case order.StateCancelled, order.StateRejected, order.StateExpired:
		out.Blocked = "order_closed"
		return out, nil
	case order.StateSubmitted, order.StateNeedsInformation, order.StateQuoted, order.StateAwaitingPayment:
		out.Blocked = "awaiting_payment"
		return out, nil
	default:
		out.Blocked = "awaiting_payment"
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
	// Staff can always record a verified completion or a failure with a
	// customer-facing reason. Neither sends anything to a supplier.
	out.CanFail, out.CanComplete = true, true
	out.UncertainOutcome = rows.purchase != nil && (rows.purchase.PostClaimed || rows.purchase.CreateClaimedAt != nil) && !confirmedNoDelivery(rows.purchase, rows.work)
	if rows.work != nil {
		return out, nil
	}
	if rows.purchase == nil {
		// Nothing was purchased for an unselected plan. Staff take over only
		// once routing is held; a concurrent selection loses to the fence.
		out.CanClaimManual = rows.plan.State == "held"
		return out, nil
	}
	entry, err := s.attempt(ctx, tx, rows.purchase)
	if err != nil {
		return out, err
	}
	// Taking over delivery means PLAYORA delivers itself: only safe when no
	// supplier delivery can still happen.
	out.CanClaimManual = manualSafe(rows.purchase, entry)
	return out, nil
}

// confirmedNoDelivery is true only with affirmative evidence that the single
// purchase request delivered nothing.
func confirmedNoDelivery(row *ent.SupplierPurchase, work *ent.ShopDelivery) bool {
	if work != nil && work.State == "processing" {
		return true // Already taken over after the same safety check.
	}
	if row.DeliverySecretID != "" || row.Delivered != "" && row.Delivered != "0" || row.ProviderID != nil {
		return false
	}
	return row.Issue == "create_not_sent" || (row.State == "failed" || row.State == "retryable") && row.Issue == ""
}

// Known payment/identity conflicts are actionable holds. A database outage or
// cancelled read must remain an error, never a successfully loaded hold view.
func resolutionPaymentBlock(err error) (string, error) {
	if errors.Is(err, ErrConflict) || errors.Is(err, identity.ErrForbidden) || ent.IsNotFound(err) {
		return "payment_or_order_hold", nil
	}
	return "", err
}

// Resolve records staff decisions without a supplier POST or extra charge.
// An explicit failure refund shares the receipt cap with every other refund.
// The unique delivery row permanently fences automated purchasing.
func (s *Purchaser) Resolve(ctx context.Context, auth *identity.Service, p *identity.Principal, id string, input ResolutionInput) error {
	if !input.Refund && (input.RefundMinor != "" || input.RefundToken != "") || auth == nil || !validID(id) || !validVersion(input.Version) || !validVersion(input.OrderVersion) || !validID(input.RequestID) || !boundedText(input.Note, 2000) || len(strings.TrimSpace(input.Note)) < 10 || input.Action != "claim_manual" && input.Action != "complete" && input.Action != "fail" || input.Action == "complete" && (!validID(input.ProofMessageID) || !input.ConfirmDelivered) || input.Action != "complete" && (input.ProofMessageID != "" || input.ConfirmDelivered) {
		return ErrInvalid
	}
	// A failure reason is shown to the customer verbatim; nothing else staff
	// type reaches the customer.
	if input.Action == "fail" && (!boundedText(input.CustomerMessage, 600) || len(strings.TrimSpace(input.CustomerMessage)) < 10) || input.Action != "fail" && (input.CustomerMessage != "" || input.AcceptUncertain || input.Refund) {
		return ErrInvalid
	}
	customer := strings.TrimSpace(input.CustomerMessage)
	switch input.Action {
	case "claim_manual":
		customer = customerManualMessage
	case "complete":
		customer = customerCompleteMessage
	}
	return auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		old, err := tx.OrderEvent.Get(ctx, input.RequestID)
		if err == nil {
			if old.OrderID == id && old.ActorID == current.User.ID && old.Action == resolutionAction(input.Action, input.Refund) && old.Message == customer {
				work, e := tx.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(id)).Only(ctx)
				if e != nil {
					return e
				}
				if input.Refund {
					refund, refundErr := tx.MoneyTransfer.Get(ctx, input.RequestID)
					if refundErr != nil {
						return refundErr
					}
					actual, amountErr := walletrefund.Minor(refund.Amount)
					if amountErr != nil || actual != input.RefundMinor {
						return ErrConflict
					}
				}
				if work.Note != input.Note || input.Action == "complete" && work.ProofMessageID != input.ProofMessageID {
					return ErrConflict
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
			if !view.CanFail || view.UncertainOutcome && !input.AcceptUncertain {
				return ErrConflict
			}
			state, next = "failed", order.StateOnHold
			if input.Refund {
				if err = walletrefund.FailShop(ctx, tx, rows.order, input.RequestID, current.User.ID, customer, input.RefundMinor, s.now(), input.RefundToken); err != nil {
					if errors.Is(err, walletrefund.ErrConflict) {
						return ErrConflict
					}
					return err
				}
			}
		}
		// Bump the obligation's version with a conditional write. A concurrent
		// purchase claim or route selection writes the same row, so the two
		// can never both commit: staff decisions permanently fence purchasing.
		if err = fenceObligation(ctx, tx, rows, s.now()); err != nil {
			return err
		}
		if rows.work == nil {
			rows.work, err = tx.ShopDelivery.Create().SetOrderID(id).SetAssignedID(current.User.ID).SetState(state).SetNote(input.Note).SetCustomerMessage(customer).SetProofMessageID(input.ProofMessageID).SetCreatedAt(s.now()).SetUpdatedAt(s.now()).Save(ctx)
		} else {
			rows.work, err = tx.ShopDelivery.UpdateOne(rows.work).AddVersion(1).SetAssignedID(current.User.ID).SetState(state).SetNote(input.Note).SetCustomerMessage(customer).SetProofMessageID(input.ProofMessageID).SetUpdatedAt(s.now()).Save(ctx)
		}
		if err != nil {
			return err
		}
		change := tx.Order.UpdateOne(rows.order).SetState(next).AddVersion(1).SetUpdatedAt(s.now())
		if next != rows.order.State {
			change.SetStateChangedAt(s.now())
		}
		changed, err := change.Save(ctx)
		if err != nil {
			return err
		}
		event, err := tx.OrderEvent.Create().SetID(input.RequestID).SetOrderID(id).SetVersion(changed.Version).SetAction(resolutionAction(input.Action, input.Refund)).SetActorID(current.User.ID).SetActorRole(current.User.Role).SetMessage(customer).SetCreatedAt(s.now()).Save(ctx)
		if err != nil {
			return err
		}
		if input.Action != "claim_manual" {
			if err = notifications.Enqueue(ctx, tx, changed.UserID, id, event.ID, "order_customer", s.now()); err != nil {
				return err
			}
		}
		if input.Action == "complete" {
			if err = ownerevents.OrderCompleted(ctx, tx, id); err != nil {
				return err
			}
		}
		return audit(ctx, tx, current.User.ID, id, "staff_resolution_"+input.Action, changed.Version, s.now())
	})
}

func resolutionAction(action string, refund bool) string {
	if action == "fail" && refund {
		return "supplier_staff_fail_refunded"
	}
	if action == "complete" {
		return "approve_completion"
	}
	return "supplier_staff_" + action
}

func fenceObligation(ctx context.Context, tx *ent.Tx, rows resolutionRows, now time.Time) error {
	var count int
	var err error
	if rows.purchase != nil {
		count, err = tx.SupplierPurchase.Update().Where(supplierpurchase.IDEQ(rows.purchase.ID), supplierpurchase.VersionEQ(rows.purchase.Version)).AddVersion(1).SetUpdatedAt(now).Save(ctx)
	} else {
		count, err = tx.SupplierRoutingPlan.Update().Where(supplierroutingplan.IDEQ(rows.plan.ID), supplierroutingplan.VersionEQ(rows.plan.Version)).AddVersion(1).SetUpdatedAt(now).Save(ctx)
	}
	if err != nil {
		return err
	}
	if count != 1 {
		return ErrConflict
	}
	return nil
}
