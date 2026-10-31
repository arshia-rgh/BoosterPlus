package shop

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"slices"
	"strconv"
	"time"

	"entgo.io/ent/dialect/sql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproduct"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpricerun"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingquote"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

const routingPriceKind = "supplier.routing_price_sync"
const routingPriceConnection = "shared-routing"
const routingPriceBatchSize = 2

type routingPriceJob struct {
	Window int64 `json:"window"`
	Batch  int   `json:"batch"`
}

func enqueueRoutingPrice(ctx context.Context, tx *ent.Tx, input routingPriceJob) error {
	raw, err := json.Marshal(input)
	if err != nil {
		return err
	}
	key := "supplier-routing-price:" + strconv.FormatInt(input.Window, 10) + ":" + strconv.Itoa(input.Batch)
	_, err = jobs.EnqueueEntTx(ctx, tx, routingPriceKind, key, raw)
	return err
}

func (s *Store) scheduleRoutingPrices(ctx context.Context, window int64) error {
	return s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		return enqueueRoutingPrice(ctx, tx, routingPriceJob{Window: window})
	})
}

// RoutingPriceSyncHandler compares once per shared product; individual source
// jobs never overwrite aggregate retail. It performs GET reads only.
func (s *Store) RoutingPriceSyncHandler() jobs.Handler {
	return func(ctx context.Context, job jobs.Job) error {
		var input routingPriceJob
		decoder := json.NewDecoder(bytes.NewReader(job.Payload))
		decoder.DisallowUnknownFields()
		if decoder.Decode(&input) != nil || input.Window <= 0 || input.Batch < 0 || input.Batch > 100000 || time.Unix(input.Window, 0).After(s.now().Add(time.Minute)) {
			return ErrInvalid
		}
		if s.supplier == nil {
			return nil
		}
		run, lease, err := s.claimRoutingPrice(ctx, input)
		if err != nil || run == nil {
			return err
		}
		return s.routingPriceBatch(ctx, input, run, lease)
	}
}

func (s *Store) claimRoutingPrice(ctx context.Context, input routingPriceJob) (out *ent.SupplierPriceRun, lease string, err error) {
	lease = uuid.NewString()
	err = s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		row, e := tx.SupplierPriceRun.Query().Where(supplierpricerun.ConnectionIDEQ(routingPriceConnection), supplierpricerun.WindowStartEQ(time.Unix(input.Window, 0).UTC())).Only(ctx)
		if ent.IsNotFound(e) {
			if input.Batch != 0 {
				return nil
			}
			row, e = tx.SupplierPriceRun.Create().SetConnectionID(routingPriceConnection).SetWindowStart(time.Unix(input.Window, 0).UTC()).SetCreatedAt(s.now()).SetUpdatedAt(s.now()).Save(ctx)
		}
		if e != nil {
			return e
		}
		if row.State != "running" || row.Batch != input.Batch {
			return nil
		}
		if row.LeaseUntil != nil && row.LeaseUntil.After(s.now()) {
			return ErrConflict
		}
		out, e = tx.SupplierPriceRun.UpdateOne(row).SetLeaseOwner(lease).SetLeaseUntil(s.now().Add(priceLease)).SetUpdatedAt(s.now()).Save(ctx)
		return e
	})
	return out, lease, err
}

func (s *Store) routingPriceFence(ctx context.Context, tx *ent.Tx, id, lease string) (*ent.SupplierPriceRun, error) {
	row, err := tx.SupplierPriceRun.Get(ctx, id)
	if err != nil {
		return nil, err
	}
	if row.ConnectionID != routingPriceConnection || row.State != "running" || row.LeaseOwner != lease || row.LeaseUntil == nil || !row.LeaseUntil.After(s.now()) {
		return nil, ErrConflict
	}
	return row, nil
}

type routingPriceRead struct {
	productID, releaseID string
	version              int
	reviewVersion        int
	definition           suppliers.RoutingDefinition
	value                Definition
	allowed              []bool
	// The last recorded check of this release, used to keep a good state
	// through a temporary lookup failure.
	reviewStatus, reviewHold string
	lastSuccess              time.Time
}

func (s *Store) readRoutingPrice(ctx context.Context, id string) (out routingPriceRead, err error) {
	err = s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		row, e := tx.ShopProduct.Get(ctx, id)
		if e != nil {
			return e
		}
		if row.State != "published" && row.State != "paused" {
			return errSkipped
		}
		if e = s.routingPriceQuoteFence(ctx, tx, row.ID, row.CurrentRelease); e != nil {
			return e
		}
		release, e := tx.ShopProductRelease.Get(ctx, row.CurrentRelease)
		if e != nil {
			return e
		}
		binding, e := tx.SupplierRoutingBinding.Get(ctx, release.ID)
		if e != nil {
			return e
		}
		legacy, e := tx.SupplierBinding.Get(ctx, release.ID)
		if e != nil && !ent.IsNotFound(e) {
			return e
		}
		value, e := definition(release.Data)
		if e != nil {
			return e
		}
		if _, e = sourceForRelease(row, release, value, legacy, binding); e != nil {
			return e
		}
		game, e := tx.Game.Get(ctx, row.GameID)
		if e != nil {
			return e
		}
		if game.Archived {
			return errSkipped
		}
		allowed, e := s.routingPermissions(ctx, tx, *binding.Data)
		if e != nil {
			return e
		}
		out = routingPriceRead{productID: id, releaseID: release.ID, version: row.Version, definition: *binding.Data, value: value, allowed: allowed}
		review, e := tx.SupplierPriceReview.Get(ctx, row.ID)
		if e != nil && !ent.IsNotFound(e) {
			return e
		}
		if review != nil {
			out.reviewVersion, out.reviewStatus = review.Version, review.Status
			if review.Automation != nil {
				out.reviewHold = review.Automation.Hold
				if review.ConnectionID == routingPriceConnection && review.ReleaseID == release.ID && review.Automation.LastSuccess != nil {
					out.lastSuccess = *review.Automation.LastSuccess
				}
			}
		}
		return nil
	})
	return out, err
}

func (s *Store) routingPriceBatch(ctx context.Context, input routingPriceJob, run *ent.SupplierPriceRun, lease string) error {
	query := s.client.ShopProduct.Query().Where(shopproduct.StateIn("published", "paused"), func(selector *sql.Selector) {
		binding := sql.Table(supplierroutingbinding.Table)
		selector.Where(sql.In(selector.C(shopproduct.FieldCurrentRelease), sql.Select(binding.C(supplierroutingbinding.FieldID)).From(binding).Where(sql.NotNull(binding.C(supplierroutingbinding.FieldReleaseID)))))
	}).Order(ent.Asc(shopproduct.FieldID)).Limit(routingPriceBatchSize)
	if run.CursorID != "" {
		query.Where(shopproduct.IDGT(run.CursorID))
	}
	rows, err := query.All(ctx)
	if err != nil {
		return err
	}
	counts := map[string]int{}
	for _, row := range rows {
		seen, e := s.readRoutingPrice(ctx, row.ID)
		if errors.Is(e, errSkipped) {
			counts["deferred"]++
			continue
		}
		if e != nil {
			return e
		}
		quantity, e := RoutingQuantity(seen.definition)
		if e != nil {
			return e
		}
		readCtx, cancel := context.WithTimeout(suppliers.WithSharedObservation(ctx), 90*time.Second)
		observations, e := s.supplier.ObserveEligibleOffers(readCtx, seen.definition, quantity.Min, seen.allowed)
		cancel()
		if e != nil {
			return e
		}
		if routingLookupFailedRecently(seen, observations, s.now()) {
			// Nothing is written; the run still reports the failed read.
			counts[priceCheckFailed]++
			continue
		}
		outcome, e := evaluateRoutingPrice(seen.definition, observations, seen.value.Variants[0].UnitAmountMinor, s.now())
		if e != nil {
			return e
		}
		status, e := s.applyRoutingPrice(ctx, run.ID, lease, seen, outcome)
		if errors.Is(e, errSkipped) {
			counts["deferred"]++
			continue
		}
		if e != nil {
			return e
		}
		counts[status]++
	}
	return s.auth.SystemTransaction(ctx, func(tx *ent.Tx) error {
		current, e := s.routingPriceFence(ctx, tx, run.ID, lease)
		if e != nil {
			return e
		}
		update := addCounts(tx.SupplierPriceRun.UpdateOne(current), counts).SetLeaseOwner("").ClearLeaseUntil().SetUpdatedAt(s.now())
		if len(rows) < routingPriceBatchSize {
			_, e = update.SetState("complete").SetFinishedAt(s.now()).Save(ctx)
			return e
		}
		if _, e = update.SetCursorID(rows[len(rows)-1].ID).SetBatch(input.Batch + 1).Save(ctx); e != nil {
			return e
		}
		return enqueueRoutingPrice(ctx, tx, routingPriceJob{Window: input.Window, Batch: input.Batch + 1})
	})
}

func (s *Store) routingPriceAuthority(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, seen routingPriceRead) error {
	if row.Version != seen.version || row.CurrentRelease != seen.releaseID || row.State != "published" && row.State != "paused" {
		return errSkipped
	}
	if err := s.routingPriceQuoteFence(ctx, tx, row.ID, row.CurrentRelease); err != nil {
		return err
	}
	current, e := tx.SupplierRoutingBinding.Get(ctx, seen.releaseID)
	if e != nil {
		return e
	}
	if current.ShopProductID != row.ID || current.ReleaseID == nil || *current.ReleaseID != row.CurrentRelease || !routingDefinitionEqual(current.Data, &seen.definition) || !routingAdoptionEqual(current.Data.Pricing, seen.definition.Pricing) {
		return errSkipped
	}
	if _, e = tx.SupplierBinding.Get(ctx, seen.releaseID); !ent.IsNotFound(e) {
		if e != nil {
			return e
		}
		return ErrConflict
	}
	allowed, e := s.routingPermissions(ctx, tx, *current.Data)
	if e != nil {
		return e
	}
	if !slices.Equal(allowed, seen.allowed) {
		return errSkipped
	}
	return nil
}

// Fresh quotes remain redeemable on their exact release. Recheck under the
// shared authorization lock so a quote created during supplier reads also wins.
func (s *Store) routingPriceQuoteFence(ctx context.Context, tx *ent.Tx, productID, releaseID string) error {
	active, err := tx.SupplierRoutingQuote.Query().Where(supplierroutingquote.ShopProductIDEQ(productID), supplierroutingquote.ReleaseIDEQ(releaseID), supplierroutingquote.OrderIDIsNil(), supplierroutingquote.ExpiresAtGT(s.now())).Exist(ctx)
	if err != nil {
		return err
	}
	if active {
		return errSkipped
	}
	return nil
}

// routingLookupGrace bounds how long a temporary lookup failure may keep the
// last good state. After it, the normal check-failed hold applies.
const routingLookupGrace = 2 * time.Hour

// routingLookupFailedRecently reports a temporary lookup failure (network,
// rate limit or provider outage) for a product whose last check was good and
// recent. The price check then leaves the product and its release unchanged
// instead of hiding it (owner, 31 October 2026). Checkout and purchase still
// make their own fresh supplier read before any order.
func routingLookupFailedRecently(seen routingPriceRead, observations []suppliers.Observation, now time.Time) bool {
	if len(observations) == 0 || seen.reviewHold != "" || seen.reviewStatus != priceCurrent && seen.reviewStatus != priceRepriced {
		return false
	}
	// A stable price creates no new release, so the last good check of this
	// release is the review's last success, not the release evidence time.
	pricing := seen.definition.Pricing
	if pricing == nil {
		return false
	}
	lastGood := pricing.ObservedAt
	if seen.lastSuccess.After(lastGood) {
		lastGood = seen.lastSuccess
	}
	if lastGood.After(now) || now.Sub(lastGood) >= routingLookupGrace {
		return false
	}
	// Paused offers are not eligible either way, but only when they were
	// already paused at the last good check; every other offer must have
	// failed with a temporary read error.
	wasPaused := map[string]bool{}
	for _, previous := range pricing.Observations {
		wasPaused[previous.CandidateID] = previous.State == suppliers.ObservationPaused
	}
	failed := false
	for _, observation := range observations {
		switch {
		case observation.State == suppliers.ObservationPaused && wasPaused[observation.CandidateID]:
		case observation.State == suppliers.ObservationUnknown && observation.Temporary:
			failed = true
		default:
			return false
		}
	}
	return failed
}
