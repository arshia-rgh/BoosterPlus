package supply

import (
	"context"
	"encoding/json"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierimport"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// AutomaticCatalogs starts bounded read-only imports under an enabled versioned
// rule. It uses the existing staff-job revocation checks and never purchases.
func (s *Store) AutomaticCatalogs(ctx context.Context, ruleID string, version int) (bool, error) {
	rule, err := s.client.ShopAutomationRule.Get(ctx, ruleID)
	if err != nil {
		return false, err
	}
	if !rule.Enabled || rule.Version != version {
		return false, ErrConflict
	}
	actor, err := s.client.User.Get(ctx, rule.UpdatedBy)
	if err != nil {
		return false, err
	}
	// An unavailable optional source must not block a healthy source. The
	// processor independently excludes stale imports and verifies each source.
	ready := false
	for _, id := range []suppliers.Connection{suppliers.NexusProduction, suppliers.FazerProduction} {
		if s.readers[id] == nil {
			continue
		}
		currentReady := false
		err = s.auth.StaffJobTransaction(ctx, actor.ID, actor.AuthVersion, func(tx *ent.Tx) error {
			current, e := tx.ShopAutomationRule.Get(ctx, ruleID)
			if e != nil {
				return e
			}
			if !current.Enabled || current.Version != version || current.UpdatedBy != actor.ID {
				return ErrConflict
			}
			conn, e := connection(ctx, tx, id, s.now())
			if e != nil {
				return e
			}
			merchant := s.readers[id].MerchantID()
			if conn.MerchantID != "" && conn.MerchantID != merchant {
				return ErrConflict
			}
			if conn.CurrentImport != "" {
				run, readErr := tx.SupplierImport.Get(ctx, conn.CurrentImport)
				if readErr != nil {
					return readErr
				}
				if run.State == "complete" && run.MerchantID == merchant && run.UpdatedAt.After(s.now().Add(-time.Hour)) {
					currentReady = true
					if run.UpdatedAt.After(s.now().Add(-15 * time.Minute)) {
						return nil
					}
				}
			}
			if conn.ActiveImport != "" {
				return nil
			}
			// Failed/unfinished imports cannot create an unbounded one-minute loop.
			last, e := tx.SupplierImport.Query().Where(supplierimport.ConnectionIDEQ(string(id))).Order(ent.Desc(supplierimport.FieldCreatedAt)).First(ctx)
			if e != nil && !ent.IsNotFound(e) {
				return e
			}
			if last != nil && last.CreatedAt.After(s.now().Add(-15*time.Minute)) {
				return nil
			}
			now := s.now()
			run, e := tx.SupplierImport.Create().SetID(uuid.NewString()).SetConnectionID(string(id)).SetMerchantID(merchant).SetCreatedBy(actor.ID).SetAuthVersion(actor.AuthVersion).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
			if e != nil {
				return e
			}
			if _, e = tx.SupplierConnection.UpdateOne(conn).SetMerchantID(merchant).SetActiveImport(run.ID).SetUpdatedAt(now).Save(ctx); e != nil {
				return e
			}
			raw, e := json.Marshal(importJob{ID: run.ID})
			if e != nil {
				return e
			}
			if _, e = jobs.EnqueueEntTx(ctx, tx, "supplier.import", "supplier-import:"+run.ID, raw); e != nil {
				return e
			}
			return audit(ctx, tx, actor.ID, run.ID, "automatic_import_requested", 1, now)
		})
		if err != nil {
			return false, err
		}
		ready = ready || currentReady
	}
	return ready, nil
}
