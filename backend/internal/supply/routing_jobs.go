package supply

import (
	"context"
	"encoding/json"
	"errors"
	"strconv"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
)

// RoutingHandler accepts only the persisted internal obligation identifier.
// Queue possession is not payment or permission: RoutePaid rechecks both.
func (s *Purchaser) RoutingHandler() jobs.Handler {
	return func(ctx context.Context, job jobs.Job) error {
		var input struct {
			ID string `json:"plan_id"`
		}
		if json.Unmarshal(job.Payload, &input) != nil || !validID(input.ID) {
			return ErrInvalid
		}
		return s.RoutePaid(ctx, input.ID)
	}
}

// WakeRouting recovers only unselected, paid work or an expired GET-only lease.
// Explicit held outcomes require staff review. Selected plans never re-enter
// comparison, and maintenance does not itself contact an external service.
func (s *Purchaser) WakeRouting(ctx context.Context) error {
	if !s.enabled && !s.fazerEnabled {
		return nil
	}
	rows, err := s.client.SupplierRoutingPlan.Query().Where(supplierroutingplan.SelectedPurchaseIDIsNil(), supplierroutingplan.StateIn("awaiting_payment", "checking"), supplierroutingplan.NextCheckLTE(s.now())).Order(ent.Asc(supplierroutingplan.FieldNextCheck), ent.Asc(supplierroutingplan.FieldID)).Limit(20).All(ctx)
	if err != nil {
		return err
	}
	for _, row := range rows {
		err = s.transaction(ctx, func(tx *ent.Tx) error {
			current, e := tx.SupplierRoutingPlan.Get(ctx, row.ID)
			if e != nil {
				return e
			}
			if current.NextCheck.After(s.now()) || current.SelectedPurchaseID != nil || current.State != "awaiting_payment" && current.State != "checking" || current.LeaseUntil != nil && current.LeaseUntil.After(s.now()) {
				return nil
			}
			current, e = tx.SupplierRoutingPlan.UpdateOne(current).SetNextCheck(s.now().Add(time.Minute)).AddVersion(1).Save(ctx)
			if e != nil {
				return e
			}
			_, e = routingPlanAuthority(ctx, tx, current)
			if e != nil {
				return e
			}
			if e = paidRouting(ctx, tx, current); e != nil {
				if errors.Is(e, ErrConflict) || errors.Is(e, identity.ErrForbidden) || ent.IsNotFound(e) {
					return nil
				}
				return e
			}
			allowed, e := s.routingAllowed(ctx, tx, current.Data.Candidates)
			if e != nil {
				return e
			}
			anyAllowed := false
			for _, active := range allowed {
				anyAllowed = anyAllowed || active
			}
			if !anyAllowed {
				return nil
			}
			payload, e := json.Marshal(map[string]string{"plan_id": current.ID})
			if e != nil {
				return e
			}
			_, e = jobs.EnqueueEntTx(ctx, tx, "supplier.route", "supplier-route-wake:"+current.ID+":"+strconv.Itoa(current.Version), payload)
			return e
		})
		if err != nil {
			return err
		}
	}
	return nil
}
