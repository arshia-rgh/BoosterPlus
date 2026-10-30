package shop

import (
	"context"
	"encoding/json"
	"strconv"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopautomationrule"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
)

type catalogImporter interface {
	AutomaticCatalogs(context.Context, string, int) (bool, error)
}

// WithAutomaticCatalogs connects read-only provider catalog refreshes.
func (s *Store) WithAutomaticCatalogs(value catalogImporter) *Store {
	s.automaticCatalogs = value
	return s
}

type automationJob struct {
	RuleID  string `json:"rule_id"`
	Version int    `json:"version"`
	Window  int64  `json:"window"`
	Lease   string `json:"lease"`
	After   string `json:"after"`
	Force   bool   `json:"force,omitempty"`
	// Nexus selects the separate maintenance job for staff-published Nexus
	// listings; otherwise the job is FazerCards automatic publishing.
	Nexus bool `json:"nexus,omitempty"`
}

func enqueueAutomation(ctx context.Context, tx *ent.Tx, input automationJob) error {
	raw, e := json.Marshal(input)
	if e != nil {
		return e
	}
	kind, prefix := "shop.automation", "shop-automation:"
	if input.Nexus {
		kind, prefix = "shop.nexus_maintenance", "shop-nexus-maintenance:"
	}
	key := prefix + input.RuleID + ":" + strconv.Itoa(input.Version) + ":" + strconv.FormatInt(input.Window, 10) + ":" + input.After
	_, e = jobs.EnqueueEntTx(ctx, tx, kind, key, raw)
	return e
}

// RequestShopAutomation queues a bounded run of the saved enabled rule.
func (s *Store) RequestShopAutomation(ctx context.Context, p *identity.Principal, id string, version int) error {
	if !validID(id) || !validVersion(version) {
		return ErrInvalid
	}
	return s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, _ *identity.Principal) error {
		rule, e := tx.ShopAutomationRule.Get(ctx, id)
		if e != nil {
			return e
		}
		if !rule.Enabled || rule.Version != version {
			return ErrConflict
		}
		return enqueueAutomation(ctx, tx, automationJob{RuleID: id, Version: version, Window: s.now().Unix(), Force: true})
	})
}
func (s *Store) scheduleShopAutomation(ctx context.Context) error {
	if s.automaticCatalogs == nil {
		return nil
	}
	rules, e := s.client.ShopAutomationRule.Query().Where(shopautomationrule.EnabledEQ(true)).Limit(200).All(ctx)
	if e != nil {
		return e
	}
	for _, rule := range rules {
		if rule.LastRunAt != nil && rule.LastRunAt.After(s.now().Add(-s.interval())) || rule.LeaseUntil != nil && rule.LeaseUntil.After(s.now()) {
			continue
		}
		if e = s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
			window := s.now().Truncate(time.Minute).Unix()
			if err := enqueueAutomation(ctx, tx, automationJob{RuleID: rule.ID, Version: rule.Version, Window: window}); err != nil {
				return err
			}
			// Also queued on its own, so a failing FazerCards pass never
			// stalls Nexus upkeep; the shared rule lease keeps them apart.
			return enqueueAutomation(ctx, tx, automationJob{RuleID: rule.ID, Version: rule.Version, Window: window, Nexus: true})
		}); e != nil {
			return e
		}
	}
	return nil
}

// ShopAutomationHandler publishes and updates FazerCards products
// automatically. It uses a rule lease as well as per-listing revision fences.
// Each continuation is a new durable job, so catalog size cannot exceed a lease.
func (s *Store) ShopAutomationHandler() jobs.Handler { return s.catalogHandler(false) }

// NexusMaintenanceHandler is the separate job that keeps staff-published Nexus
// listings (one Nexus offer, default markup, no fixed price) current. It runs
// after each FazerCards pass under the same rule lease, never concurrently,
// and never creates or publishes a Nexus product.
func (s *Store) NexusMaintenanceHandler() jobs.Handler { return s.catalogHandler(true) }

func (s *Store) catalogHandler(nexus bool) jobs.Handler {
	return func(ctx context.Context, job jobs.Job) error {
		var input automationJob
		if json.Unmarshal(job.Payload, &input) != nil || input.Nexus != nexus || !validID(input.RuleID) || !validVersion(input.Version) || input.Window <= 0 || len(input.After) > 64 {
			return ErrInvalid
		}
		if s.automaticCatalogs == nil {
			return nil
		}
		rule, e := s.client.ShopAutomationRule.Get(ctx, input.RuleID)
		if e != nil {
			return e
		}
		if !rule.Enabled || rule.Version != input.Version {
			return nil
		}
		if input.After == "" && !nexus {
			ready, refreshErr := s.automaticCatalogs.AutomaticCatalogs(ctx, input.RuleID, input.Version)
			if refreshErr != nil {
				return refreshErr
			}
			if !ready {
				return nil
			}
		}
		lease := input.Lease
		if lease == "" {
			lease = uuid.NewString()
		}
		claimed := false
		e = s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
			row, rowErr := tx.ShopAutomationRule.Get(ctx, input.RuleID)
			if rowErr != nil {
				return rowErr
			}
			if !row.Enabled || row.Version != input.Version {
				return nil
			}
			if input.After == "" && !nexus && !input.Force && row.LastRunAt != nil && row.LastRunAt.After(s.now().Add(-s.interval())) {
				return nil
			}
			if input.After != "" && row.LeaseOwner != lease {
				return nil
			}
			if row.LeaseOwner != lease && row.LeaseUntil != nil && row.LeaseUntil.After(s.now()) {
				return nil
			}
			update := tx.ShopAutomationRule.UpdateOne(row).SetLeaseOwner(lease).SetLeaseUntil(s.now().Add(6 * time.Minute)).SetIssue("")
			if input.After == "" && !nexus {
				update.SetSummary(map[string]int{"published": 0, "updated": 0, "exceptions": 0})
			}
			_, e = update.Save(ctx)
			claimed = e == nil
			return e
		})
		if e != nil || !claimed {
			return e
		}
		run := s.RunShopAutomation
		if nexus {
			run = s.RunNexusMaintenance
		}
		next, counts, e := run(ctx, input.RuleID, input.Version, lease, input.After)
		if e != nil {
			return e
		}
		return s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
			row, rowErr := tx.ShopAutomationRule.Get(ctx, input.RuleID)
			if rowErr != nil {
				return rowErr
			}
			if !row.Enabled || row.Version != input.Version || row.LeaseOwner != lease || row.LeaseUntil == nil || !row.LeaseUntil.After(s.now()) {
				return errSkipped
			}
			summary := map[string]int{}
			for k, v := range row.Summary {
				summary[k] = v
			}
			for k, v := range counts {
				if nexus {
					k = "nexus_" + k
				}
				summary[k] += v
			}
			update := tx.ShopAutomationRule.UpdateOne(row).SetSummary(summary)
			switch {
			case next != "":
				update.SetLeaseUntil(s.now().Add(6 * time.Minute))
			case nexus:
				update.SetLeaseOwner("").ClearLeaseUntil()
			default:
				update.SetLastRunAt(s.now()).SetLeaseOwner("").ClearLeaseUntil()
			}
			if _, e = update.Save(ctx); e != nil {
				return e
			}
			if next == "" {
				if nexus {
					return nil
				}
				// The separate Nexus maintenance job follows each FazerCards pass.
				// Its own window keeps it distinct from a scheduled Nexus job that
				// may already have run (or been skipped) for this window.
				return enqueueAutomation(ctx, tx, automationJob{RuleID: input.RuleID, Version: input.Version, Window: s.now().UnixNano(), Nexus: true})
			}
			input.Lease, input.After = lease, next
			return enqueueAutomation(ctx, tx, input)
		})
	}
}
