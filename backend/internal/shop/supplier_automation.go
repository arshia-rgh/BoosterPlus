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
	Hold                string     `json:"hold"`
	Release             string     `json:"release"`
	Availability        string     `json:"availability"`
	Issue               string     `json:"issue"`
	LastSuccessAt       *time.Time `json:"last_success_at"`
	NextCheckAt         *time.Time `json:"next_check_at"`
	Recoveries          int        `json:"recoveries"`
	PublishWhenReleased bool       `json:"publish_when_released"`
	LastAction          string     `json:"last_action"`
	LastActionAt        *time.Time `json:"last_action_at"`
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
	if outcome.Quote != nil {
		a.Release = outcome.Release
	}
	if a.Release == "" {
		a.Release = "unknown"
	}
	if a.Release == "unreleased" {
		a.ObservedUnreleased = true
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
	case priceUnreleased:
		a.Availability, a.Issue, a.Recoveries, a.RetryStep = "unavailable", "", 0, 0
		if a.Hold != priceRequirements && a.Hold != priceRefresh {
			a.Hold = "unreleased"
		}
	case priceUnavailable:
		a.Availability, a.Recoveries = "unavailable", 0
		if a.Hold != priceRequirements && a.Hold != priceRefresh && a.Hold != "unreleased" {
			a.Hold = "unavailable"
		}
		a.Issue = ""
		retry()
	case priceCurrent, priceRepriced:
		a.Availability, a.Issue, a.RetryStep = "available", "", 0
		if a.Hold == "unreleased" && a.Release != "released" {
			a.Issue = "release_unknown"
			break
		}
		if a.Hold == "unavailable" || a.Hold == "unreleased" {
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

// prepareReleaseApproval arms only an existing reviewed unreleased draft, or
// retains the exact eight owner-authorized snapshots from migration 53.
func prepareReleaseApproval(a *suppliers.AutomationState, row *ent.ShopProduct, seen priceObservation, outcome priceOutcome) {
	if !seen.Draft {
		return
	}
	if a.Approval != "" && a.Approval != "revoked" && !approvedDraft(a, row, &seen.Binding) {
		a.Approval, a.ApprovedVersion, a.ApprovedDraft, a.ApprovedBinding = "revoked", row.Version, nil, nil
		a.Hold, a.Issue = priceRefresh, "draft_changed"
		return
	}
	if (a.Approval == "" || a.Approval == "revoked" && row.Version > a.ApprovedVersion) && outcome.Status == priceUnreleased {
		value, err := definition(row.Draft)
		if err == nil && value.Reviewed && len(validateCurrentPublication(value)) == 0 {
			a.Approval, a.ApprovedVersion, a.ApprovedDraft = "reviewed-draft", row.Version, row.Draft
			binding := seen.Binding
			a.ApprovedBinding = &binding
			a.Hold, a.Issue = "unreleased", ""
		}
	}
	if (a.Approval == "" || a.Approval == "revoked") && outcome.Status != priceCheckFailed {
		a.Hold, a.Issue = priceRefresh, "draft_review_required"
		if a.Approval == "revoked" {
			a.Issue = "draft_changed"
		}
	}
}

// publishReleasedDraft uses a prospective owner/review approval snapshot. It
// never publishes a newly discovered offer or guesses a release/region status.
func (s *Store) publishReleasedDraft(ctx context.Context, tx *ent.Tx, row *ent.ShopProduct, seen priceObservation, outcome priceOutcome, a *suppliers.AutomationState, runID string) (*ent.ShopProduct, string, error) {
	if !seen.Draft || row.State != "draft" || row.CurrentRelease != "" || row.Version != seen.Version || !approvedDraft(a, row, &seen.Binding) || !a.ObservedUnreleased || outcome.Release != "released" || outcome.Quote == nil || outcome.Status != priceCurrent && outcome.Status != priceRepriced || a.Hold == priceRequirements || a.Hold == priceRefresh {
		return row, "", nil
	}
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
	if _, err = tx.ShopProductEvent.Create().SetProductID(row.ID).SetVersion(row.Version).SetAction("supplier_auto_published").SetActorID("").SetNote("Published after confirmed release under the saved approval.").SetCreatedAt(now).Save(ctx); err != nil {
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
