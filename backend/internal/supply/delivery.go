package supply

import (
	"context"
	"encoding/json"
	"errors"
	"strconv"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/orderevent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/secretbundle"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopdelivery"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/notifications"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownerevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/vault"
)

// projectDelivery reports supplier evidence to the customer order without
// manufacturing manual proofs, refunds or failures. Only verified complete
// delivery completes the order; every other supplier outcome (rejection,
// cancellation, uncertainty, partial delivery, price or eligibility holds)
// keeps the order processing with an honest delay until staff resolve it.
func (s *Purchaser) projectDelivery(ctx context.Context, tx *ent.Tx, purchase *ent.SupplierPurchase, state, issue string) error {
	resolved, err := tx.ShopDelivery.Query().Where(shopdelivery.OrderIDEQ(purchase.OrderID)).Exist(ctx)
	if err != nil {
		return err
	}
	if resolved {
		return nil
	}
	row, err := tx.Order.Get(ctx, purchase.OrderID)
	if err != nil {
		return err
	}
	// Payment holds and service cases keep their own state. Only an older
	// supplier-review hold (from earlier releases) returns to processing.
	if row.State != order.StateQueued && row.State != order.StateInProgress && !supplierReviewHold(ctx, tx, row) {
		return nil
	}
	next, action, message, notify := order.StateInProgress, "supplier_delivery_delayed", CustomerDelayMessage, false
	switch {
	case state == "completed" && issue == "":
		next, action, message, notify = order.StateCompleted, "approve_completion", customerCompleteMessage, true
	case state == "pending" && issue == "":
		next, action, message, notify = order.StateInProgress, "supplier_delivery_started", "Payment is confirmed and your delivery is in progress. Check Delivery for any action needed.", true
	}
	if next == row.State {
		return nil
	}
	if !validVersion(row.Version) {
		return ErrConflict
	}
	row, err = tx.Order.UpdateOne(row).SetState(next).SetStateChangedAt(s.now()).AddVersion(1).SetUpdatedAt(s.now()).Save(ctx)
	if err != nil {
		return err
	}
	entry, err := tx.OrderEvent.Create().SetOrderID(row.ID).SetVersion(row.Version).SetAction(action).SetMessage(message).SetActorRole("system").SetActorID("").SetCreatedAt(s.now()).Save(ctx)
	if err != nil {
		return err
	}
	if next == order.StateCompleted {
		if err = ownerevents.OrderCompleted(ctx, tx, row.ID); err != nil {
			return err
		}
	}
	if !notify {
		return nil
	}
	return notifications.Enqueue(ctx, tx, row.UserID, row.ID, entry.ID, "order_customer", s.now())
}

// CustomerDelayMessage is the only automatic customer wording for any supplier
// problem. It never names suppliers, balances, errors or retries.
const CustomerDelayMessage = "Your payment is confirmed and your delivery is processing. You don’t need to pay or order again."

func supplierReviewHold(ctx context.Context, tx *ent.Tx, row *ent.Order) bool {
	if row.State != order.StateOnHold {
		return false
	}
	exists, err := tx.OrderEvent.Query().Where(orderevent.OrderIDEQ(row.ID), orderevent.VersionEQ(row.Version), orderevent.ActionEQ("supplier_delivery_review"), orderevent.ActorRoleEQ("system")).Exist(ctx)
	return err == nil && exists
}

func scheduleDispatch(ctx context.Context, tx *ent.Tx, row *ent.SupplierPurchase) error {
	payload, err := json.Marshal(map[string]string{"purchase_id": row.ID})
	if err != nil {
		return err
	}
	_, err = jobs.EnqueueEntTx(ctx, tx, "supplier.dispatch", "supplier-wake:"+row.ID+":"+strconv.Itoa(row.Version), payload)
	return err
}

// RevealCodesInTransaction requires the current owning customer and settled
// evidence again. Private codes never go into notifications or ordinary views.
func (s *Purchaser) RevealCodesInTransaction(ctx context.Context, tx *ent.Tx, p *identity.Principal, orderID string) ([]suppliers.DeliveredKey, error) {
	if p.User.Role != identity.RoleCustomer || p.Session.Portal != string(identity.PortalCustomer) {
		return nil, identity.ErrForbidden
	}
	row, err := tx.SupplierPurchase.Query().Where(supplierpurchase.OrderIDEQ(orderID), supplierpurchase.UserIDEQ(p.User.ID)).Only(ctx)
	if err != nil {
		return nil, err
	}
	if row.State != "completed" || row.Issue != "" || row.DeliverySecretID == "" {
		return nil, ErrConflict
	}
	if err = paymentEvidence(ctx, tx, row, true); err != nil {
		return nil, err
	}
	secret, err := tx.SecretBundle.Get(ctx, row.DeliverySecretID)
	if err != nil {
		return nil, err
	}
	if secret.Purpose != secretbundle.PurposeSupplierDelivery || secret.ResourceID != row.ID || secret.OwnerID != p.User.ID || secret.State != secretbundle.StateActive || !secret.ExpiresAt.After(s.now()) || secret.CipherOwnerID != "" {
		return nil, ErrUnavailable
	}
	raw, err := s.keys.Open(secret.ID, vault.Scope{Purpose: "supplier_delivery", ResourceID: row.ID, OwnerID: p.User.ID}, vault.Envelope{KeyID: secret.KeyVersion, WrappedKey: secret.WrappedKey, Payload: secret.EncryptedPayload})
	if err != nil {
		return nil, err
	}
	defer clear(raw)
	var keys []suppliers.DeliveredKey
	if json.Unmarshal(raw, &keys) != nil || len(keys) == 0 {
		return nil, ErrUnavailable
	}
	if err = audit(ctx, tx, p.User.ID, row.ID, "codes_revealed", row.Version, s.now()); err != nil {
		return nil, err
	}
	return keys, nil
}

// WakePaid queues only unclaimed, currently paid obligations after a temporary
// pause/case. The create fence and final price read remain in Dispatch.
func (s *Purchaser) WakePaid(ctx context.Context) error {
	if !s.enabled && !s.fazerEnabled {
		return nil
	}
	rows, err := s.client.SupplierPurchase.Query().Where(supplierpurchase.PostClaimedEQ(false), supplierpurchase.StateIn("awaiting_payment", "checking"), supplierpurchase.NextCheckLTE(s.now())).Order(ent.Asc(supplierpurchase.FieldNextCheck)).Limit(20).All(ctx)
	if err != nil {
		return err
	}
	for _, row := range rows {
		err = s.transaction(ctx, func(tx *ent.Tx) error {
			current, e := tx.SupplierPurchase.Get(ctx, row.ID)
			if e != nil {
				return e
			}
			if current.PostClaimed {
				return nil
			}
			if current, e = tx.SupplierPurchase.UpdateOne(current).SetNextCheck(s.now().Add(time.Minute)).AddVersion(1).Save(ctx); e != nil {
				return e
			}
			// Unpaid/closed/paused purchases are not errors and cannot spend.
			for _, check := range []error{paid(ctx, tx, current), s.purchaseConnection(ctx, tx, current, true)} {
				if check == nil {
					continue
				}
				if errors.Is(check, ErrConflict) || errors.Is(check, ErrUnavailable) || errors.Is(check, identity.ErrForbidden) || errors.Is(check, suppliers.ErrReadOnly) || ent.IsNotFound(check) {
					return nil
				}
				return check
			}
			return scheduleDispatch(ctx, tx, current)
		})
		if err != nil {
			return err
		}
	}
	return nil
}
