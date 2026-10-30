package shop

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// AutomationView contains no approval snapshots, raw responses or source costs.
type AutomationView struct {
	// Deprecated response aliases keep already-open admin bundles readable.
	// They are inert constants and never reflect provider metadata or approval.
	LegacyRelease             string     `json:"release"`
	LegacyPublishWhenReleased bool       `json:"publish_when_released"`
	Hold                      string     `json:"hold"`
	Availability              string     `json:"availability"`
	Issue                     string     `json:"issue"`
	LastSuccessAt             *time.Time `json:"last_success_at"`
	NextCheckAt               *time.Time `json:"next_check_at"`
	Recoveries                int        `json:"recoveries"`
	PublishWhenReady          bool       `json:"publish_when_ready"`
	LastAction                string     `json:"last_action"`
	LastActionAt              *time.Time `json:"last_action_at"`
}

func sameDocument(a, b any) bool {
	x, e1 := json.Marshal(a)
	y, e2 := json.Marshal(b)
	return e1 == nil && e2 == nil && string(x) == string(y)
}

func (s *Store) observeDraft(ctx context.Context, row *ent.ShopProduct, merchant string) (priceObservation, bool, error) {
	binding, err := s.client.SupplierBinding.Get(ctx, row.ID)
	if ent.IsNotFound(err) {
		return priceObservation{}, false, nil
	}
	if err != nil {
		return priceObservation{}, false, err
	}
	if binding.ReleaseID != nil || binding.ShopProductID != row.ID || binding.Data == nil || binding.Data.MerchantID != merchant || binding.Data.OverrideMinor != "" {
		return priceObservation{}, false, nil
	}
	value, err := definition(row.Draft)
	if err != nil {
		return priceObservation{}, false, err
	}
	seen, ok := observe(row.ID, "", value, binding.Data)
	if !ok {
		return priceObservation{}, false, nil
	}
	seen.Version, seen.Draft = row.Version, true
	return seen, true, nil
}

func retryDelay(step int) time.Duration {
	if step < 1 {
		return 2 * time.Minute
	}
	if step == 1 {
		return 5 * time.Minute
	}
	return 15 * time.Minute
}

// advanceAutomation never infers absence from a transport error or overrides a
// staff pause. A requirements hold is sticky until a newly reviewed release.
func advanceAutomation(previous *suppliers.AutomationState, outcome priceOutcome, releaseChanged bool, now time.Time) (suppliers.AutomationState, *time.Time) {
	a := suppliers.AutomationState{Release: "unknown", Availability: "unknown"}
	if previous != nil {
		a = *previous
	}
	if releaseChanged {
		a.Hold, a.Recoveries, a.Issue = "", 0, ""
	}
	// Old metadata-only holds require a real availability check, never a change
	// to isReleased. Preserve separate requirements and staff lifecycle holds.
	if a.Hold == "unreleased" {
		a.Hold, a.Issue = "availability_pending", ""
	}
	var next *time.Time
	retry := func() { t := now.Add(retryDelay(a.RetryStep)); next = &t; a.RetryStep = min(a.RetryStep+1, 2) }
	oldHold := a.Hold
	switch outcome.Status {
	case priceCheckFailed:
		a.Availability, a.Issue, a.Recoveries = "unknown", "check_failed", 0
		retry()
	case priceRequirements, priceRefresh:
		a.Availability, a.Hold, a.Issue, a.Recoveries = "unknown", outcome.Status, outcome.Status, 0
	case priceUnavailable:
		a.Availability, a.Recoveries = "unavailable", 0
		if a.Hold != priceRequirements && a.Hold != priceRefresh {
			a.Hold = "unavailable"
		}
		a.Issue = ""
		retry()
	case priceCurrent, priceRepriced:
		a.Availability, a.Issue, a.RetryStep = "available", "", 0
		// A fresh exact match to the immutable published requirements is
		// sufficient to recover an earlier transient requirements change.
		// Publication/artwork review holds are deliberately not cleared here.
		if a.Hold == priceRequirements {
			a.Hold, a.Recoveries = "", 0
		}
		if a.Hold == "availability_pending" {
			a.Hold, a.Recoveries = "", 0
		}
		if a.Hold == "unavailable" {
			if a.Recoveries == 0 || a.LastSuccess != nil && now.Sub(*a.LastSuccess) >= time.Minute {
				a.Recoveries++
			}
			if a.Recoveries >= 2 {
				a.Hold, a.Recoveries = "", 0
			} else {
				retry()
			}
		}
		a.LastSuccess = &now
	}
	if outcome.Status != priceCheckFailed && outcome.Status != priceRefresh {
		a.LastSuccess = &now
	}
	if oldHold != a.Hold {
		a.LastAction, a.LastActionAt = "purchases_held", &now
		if a.Hold == "" {
			a.LastAction = "purchases_resumed"
		}
	} else if outcome.Status == priceRepriced && a.Hold == "" {
		a.LastAction, a.LastActionAt = "price_updated", &now
	}
	return a, next
}

func approvedDraft(a *suppliers.AutomationState, row *ent.ShopProduct, binding *suppliers.ListingBinding) bool {
	return a != nil && a.Approval != "" && a.Approval != "revoked" && a.ApprovedVersion == row.Version && sameDocument(a.ApprovedDraft, row.Draft) && sameDocument(a.ApprovedBinding, binding)
}

// prepareReleaseApproval preserves existing exact approvals. Supplier metadata
// never authorizes a new draft; unapproved or edited drafts stay private.
func prepareReleaseApproval(a *suppliers.AutomationState, row *ent.ShopProduct, seen priceObservation, outcome priceOutcome) {
	if !seen.Draft {
		return
	}
	if a.Approval != "" && a.Approval != "revoked" && !approvedDraft(a, row, &seen.Binding) {
		a.Approval, a.ApprovedVersion, a.ApprovedDraft, a.ApprovedBinding = "revoked", row.Version, nil, nil
		a.Hold, a.Issue = priceRefresh, "draft_changed"
		return
	}
	if (a.Approval == "" || a.Approval == "revoked") && outcome.Status != priceCheckFailed {
		a.Hold, a.Issue = priceRefresh, "draft_review_required"
		if a.Approval == "revoked" {
			a.Issue = "draft_changed"
		}
	}
}

// publishApprovedDraft uses an existing exact approval and fresh availability.
// It never publishes a newly discovered offer or ignores changed requirements.
func (s *Store) publishApprovedDraft(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, seen priceObservation, outcome priceOutcome, a *suppliers.AutomationState, runID string) (*ent.ShopProduct, string, error) {
	if !seen.Draft || row.State != "draft" || row.CurrentRelease != "" || row.Version != seen.Version || !approvedDraft(a, row, &seen.Binding) || outcome.Quote == nil || outcome.Status != priceCurrent && outcome.Status != priceRepriced || a.Hold != "" {
		return row, "", nil
	}
	// Owner (30 October 2026): only FazerCards products are published
	// automatically. This path is inert for Nexus: it only accepts the eight
	// owner-approved, never-released draft revisions (all published since),
	// and edits or any release revoke that approval.
	value, err := definition(row.Draft)
	if err != nil {
		return nil, "", err
	}
	// The explicit owner snapshot approval replaces only this old workflow flag.
	// It does not waive artwork, terms, recipient, merchant or game validation.
	value.Reviewed = true
	value.Variants[0].UnitAmountMinor = outcome.NewMinor
	binding := seen.Binding
	binding.Product = outcome.Quote.Product
	if binding.OverrideMinor != "" || !supplierMatches(value, &binding) || !s.supplier.MerchantConfigured(binding.Connection, binding.MerchantID) {
		return nil, "", ErrConflict
	}
	if issues := validateCurrentPublication(value); len(issues) > 0 {
		return nil, "", &Invalid{issues}
	}
	if err = checkArtwork(ctx, tx.Client(), value); err != nil {
		return nil, "", err
	}
	game, err := tx.Game.Get(ctx, row.GameID)
	if err != nil {
		return nil, "", err
	}
	if !game.Published || game.Archived || game.Paused {
		return nil, "", ErrConflict
	}
	available, err := catalog.GameAvailable(ctx, tx.Client(), game, "shop")
	if err != nil {
		return nil, "", err
	}
	if !available {
		return nil, "", ErrConflict
	}
	conn, err := tx.SupplierConnection.Get(ctx, string(binding.Connection))
	if err != nil {
		return nil, "", err
	}
	if conn.MerchantID != binding.MerchantID {
		return nil, "", ErrConflict
	}
	data, err := document(value)
	if err != nil {
		return nil, "", err
	}
	now := s.now()
	// An approved draft never becomes a second listing for a product that
	// another active listing already sells; it waits for staff instead.
	if err = claimIdentity(ctx, tx, row, nil, &binding, now); err != nil {
		var duplicate *Invalid
		if errors.As(err, &duplicate) {
			a.Hold, a.Issue = priceRefresh, "duplicate_listing"
			return row, "", nil
		}
		return nil, "", err
	}
	release, err := tx.ShopProductRelease.Create().SetProductID(row.ID).SetVersion(row.Version + 1).SetData(data).SetCreatedAt(now).Save(ctx)
	if ent.IsConstraintError(err) {
		return nil, "", ErrConflict
	}
	if err != nil {
		return nil, "", err
	}
	if _, err = tx.SupplierBinding.Create().SetID(release.ID).SetReleaseID(release.ID).SetShopProductID(row.ID).SetData(&binding).SetCreatedAt(now).Save(ctx); err != nil {
		return nil, "", err
	}
	if _, err = tx.SupplierBinding.UpdateOneID(row.ID).SetData(&binding).Save(ctx); err != nil {
		return nil, "", err
	}
	row, err = tx.ShopProduct.UpdateOne(row).AddVersion(1).SetState("published").SetCurrentRelease(release.ID).SetDraft(data).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		return nil, "", err
	}
	if _, err = tx.ShopProductEvent.Create().SetProductID(row.ID).SetVersion(row.Version).SetAction("supplier_auto_published").SetActorID("").SetNote("Published after availability and product checks passed under the saved approval.").SetCreatedAt(now).Save(ctx); err != nil {
		return nil, "", err
	}
	_, err = tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID("").SetActorReference("system:supplier-price-sync").SetAction("shop_product_supplier_auto_published").SetTargetID(row.ID).SetMetadata(map[string]string{"run": runID, "approval": a.Approval, "release": release.ID}).SetCreatedAt(now).Save(ctx)
	if err != nil {
		return nil, "", err
	}
	a.Hold, a.Issue, a.LastAction, a.LastActionAt, a.Recoveries = "", "", "published_automatically", &now, 0
	return row, release.ID, nil
}

func automationBlocked(review *ent.SupplierPriceReview, releaseID string) bool {
	return review != nil && review.ReleaseID == releaseID && review.Automation != nil && review.Automation.Hold != ""
}

func (s *Store) automationPermits(ctx context.Context, c *ent.Client, id, releaseID string) (bool, error) {
	review, err := c.SupplierPriceReview.Get(ctx, id)
	if ent.IsNotFound(err) {
		return true, nil
	}
	if err != nil {
		return false, err
	}
	return !automationBlocked(review, releaseID), nil
}

func publicationProblem(err error) bool {
	var invalid *Invalid
	return errors.As(err, &invalid) || errors.Is(err, ErrConflict)
}

// publicationHold records a failed publication as a hold, never as a price update.
func publicationHold(a *suppliers.AutomationState, previous *ent.SupplierPriceReview, now time.Time) {
	a.Hold, a.Issue = priceRefresh, "publication_rules"
	if previous != nil && previous.Automation != nil && previous.Automation.Hold == priceRefresh {
		a.LastAction, a.LastActionAt = previous.Automation.LastAction, previous.Automation.LastActionAt
	} else {
		a.LastAction, a.LastActionAt = "purchases_held", &now
	}
}
