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
}

func enqueueAutomation(ctx context.Context, tx *ent.Tx, input automationJob) error {
	raw, e := json.Marshal(input)
	if e != nil {
		return e
	}
	key := "shop-automation:" + input.RuleID + ":" + strconv.Itoa(input.Version) + ":" + strconv.FormatInt(input.Window, 10) + ":" + input.After
	_, e = jobs.EnqueueEntTx(ctx, tx, "shop.automation", key, raw)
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
			return enqueueAutomation(ctx, tx, automationJob{RuleID: rule.ID, Version: rule.Version, Window: s.now().Truncate(time.Minute).Unix()})
		}); e != nil {
			return e
		}
	}
	return nil
}

// ShopAutomationHandler uses a rule lease as well as per-listing revision fences.
// Each continuation is a new durable job, so catalog size cannot exceed a lease.
func (s *Store) ShopAutomationHandler() jobs.Handler {
	return func(ctx context.Context, job jobs.Job) error {
		var input automationJob
		if json.Unmarshal(job.Payload, &input) != nil || !validID(input.RuleID) || !validVersion(input.Version) || input.Window <= 0 || len(input.After) > 64 {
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
		if input.After == "" {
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
			if input.After == "" && !input.Force && row.LastRunAt != nil && row.LastRunAt.After(s.now().Add(-s.interval())) {
				return nil
			}
			if input.After != "" && row.LeaseOwner != lease {
				return nil
			}
			if row.LeaseOwner != lease && row.LeaseUntil != nil && row.LeaseUntil.After(s.now()) {
				return nil
			}
			update := tx.ShopAutomationRule.UpdateOne(row).SetLeaseOwner(lease).SetLeaseUntil(s.now().Add(6 * time.Minute)).SetIssue("")
			if input.After == "" {
				update.SetSummary(map[string]int{"published": 0, "updated": 0, "exceptions": 0})
			}
			_, e = update.Save(ctx)
			claimed = e == nil
			return e
		})
		if e != nil || !claimed {
			return e
		}
		next, counts, e := s.RunShopAutomation(ctx, input.RuleID, input.Version, lease, input.After)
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
				summary[k] += v
			}
			update := tx.ShopAutomationRule.UpdateOne(row).SetSummary(summary)
			if next == "" {
				update.SetLastRunAt(s.now()).SetLeaseOwner("").ClearLeaseUntil()
			} else {
				update.SetLeaseUntil(s.now().Add(6 * time.Minute))
			}
			if _, e = update.Save(ctx); e != nil {
				return e
			}
			if next == "" {
				return nil
			}
			input.Lease, input.After = lease, next
			return enqueueAutomation(ctx, tx, input)
		})
	}
}
