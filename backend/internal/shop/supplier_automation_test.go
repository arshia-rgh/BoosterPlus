package shop

import (
	"net/http"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestAutomationHoldsRecoveryAndUnknownRelease(t *testing.T) {
	now := time.Date(2026, 10, 25, 12, 0, 0, 0, time.UTC)
	unavailable := priceOutcome{Status: priceUnavailable}
	state, next := advanceAutomation(nil, unavailable, false, now)
	if state.Hold != "unavailable" || next == nil || !next.Equal(now.Add(2*time.Minute)) {
		t.Fatal(state, next)
	}
	good := priceOutcome{Status: priceCurrent, Release: "released", Quote: &suppliers.Quote{}}
	first, next := advanceAutomation(&state, good, false, now.Add(2*time.Minute))
	if first.Hold != "unavailable" || first.Recoveries != 1 || next == nil {
		t.Fatal("recovery needs confirmation", first)
	}
	duplicate, _ := advanceAutomation(&first, good, false, now.Add(2*time.Minute))
	if duplicate.Hold != "unavailable" || duplicate.Recoveries != 1 {
		t.Fatal("same-time checks recovered", duplicate)
	}
	second, _ := advanceAutomation(&first, good, false, now.Add(4*time.Minute))
	if second.Hold != "" || second.LastAction != "purchases_resumed" {
		t.Fatal("second recovery", second)
	}
	pending := suppliers.AutomationState{Hold: "unreleased", Release: "unreleased", ObservedUnreleased: true}
	unknown := good
	unknown.Release = "unknown"
	for i := range 3 {
		pending, _ = advanceAutomation(&pending, unknown, false, now.Add(time.Duration(i)*time.Minute))
	}
	if pending.Hold != "unreleased" || pending.Issue != "release_unknown" {
		t.Fatal("missing release opened sales", pending)
	}
	for _, hold := range []string{priceRequirements, priceRefresh} {
		previous := suppliers.AutomationState{Hold: hold}
		after, _ := advanceAutomation(&previous, good, false, now)
		if after.Hold != hold {
			t.Fatal("review hold auto-cleared", after)
		}
		after, _ = advanceAutomation(&previous, good, true, now)
		if after.Hold != "" {
			t.Fatal("new reviewed release retained old hold", after)
		}
	}
}

func TestAutomationNetworkFailureKeepsEvidenceAndBacksOff(t *testing.T) {
	now := time.Now().UTC()
	state := suppliers.AutomationState{Release: "released", Availability: "available", LastSuccess: &now}
	for i, want := range []time.Duration{2 * time.Minute, 5 * time.Minute, 15 * time.Minute, 15 * time.Minute} {
		at := now.Add(time.Duration(i) * time.Hour)
		next, due := advanceAutomation(&state, priceOutcome{Status: priceCheckFailed}, false, at)
		if next.Hold != "" || next.Availability != "unknown" || next.Release != "released" || due == nil || due.Sub(at) != want || !next.LastSuccess.Equal(now) {
			t.Fatal("failure fabricated new evidence", next, due)
		}
		state = next
	}
	binding := pricedBinding("", 1500, "one")
	seen := pricedObservation(t, binding, "115")
	for _, code := range []int{404, 410, 429, 503} {
		outcome := evaluatePrice(seen, suppliers.Quote{}, &suppliers.ReadFailure{Status: code})
		want := priceUnavailable
		if code == http.StatusTooManyRequests || code == 503 {
			want = priceCheckFailed
		}
		if outcome.Status != want || outcome.Total != "" {
			t.Fatal("wrong outcome", code, outcome)
		}
	}
}

func TestAutomaticPublicationApprovalBindsExactRevision(t *testing.T) {
	binding := pricedBinding("", 1500, "one")
	row := &ent.ShopProduct{Version: 4, Draft: map[string]any{"title": "approved"}}
	approval := &suppliers.AutomationState{Approval: "owner-autosupply194", ApprovedVersion: 4, ApprovedDraft: map[string]any{"title": "approved"}, ApprovedBinding: &binding}
	if !approvedDraft(approval, row, &binding) {
		t.Fatal("exact approval lost")
	}
	changed := binding
	changed.MarkupBPS = 2000
	if approvedDraft(approval, row, &changed) {
		t.Fatal("changed pricing accepted")
	}
	row.Draft = map[string]any{"title": "edited"}
	row.Version++
	prepareReleaseApproval(approval, row, priceObservation{Draft: true, Binding: binding}, priceOutcome{Status: priceUnreleased})
	if approval.Approval != "revoked" || approval.Hold != priceRefresh || approvedDraft(approval, row, &binding) {
		t.Fatal("changed draft auto-approved", approval)
	}
	// A later supplier check cannot reinterpret that same edited revision as approval.
	prepareReleaseApproval(approval, row, priceObservation{Draft: true, Binding: binding}, priceOutcome{Status: priceUnreleased})
	if approval.Approval != "revoked" {
		t.Fatal("approval silently rearmed")
	}
}

func TestAutomaticHoldIsBoundToCurrentRelease(t *testing.T) {
	review := &ent.SupplierPriceReview{ReleaseID: "release-a", Automation: &suppliers.AutomationState{Hold: "unavailable"}}
	if !automationBlocked(review, "release-a") || automationBlocked(review, "release-b") || automationBlocked(nil, "release-a") {
		t.Fatal("hold binding")
	}
	review.Automation = nil
	if automationBlocked(review, "release-a") {
		t.Fatal("fixed price acquired automation hold")
	}
}

func TestPublicationFailureIsHeldRatherThanRecordedAsRepriced(t *testing.T) {
	now := time.Now().UTC()
	a := &suppliers.AutomationState{LastAction: "price_updated", LastActionAt: &now}
	publicationHold(a, nil, now)
	if a.Hold != priceRefresh || a.LastAction != "purchases_held" {
		t.Fatal("failed publication recorded a price change", a)
	}
	later := now.Add(time.Minute)
	prior := &ent.SupplierPriceReview{Automation: a}
	b := *a
	publicationHold(&b, prior, later)
	if !b.LastActionAt.Equal(now) {
		t.Fatal("unchanged hold invented another action")
	}
	current := priceOutcome{Status: priceRefresh}
	next, _ := advanceAutomation(a, current, false, later)
	if next.LastSuccess != nil {
		t.Fatal("validation failure presented as successful supplier read")
	}
}

func TestInactiveAutomaticViewHasNoFutureRetry(t *testing.T) {
	now := time.Now().UTC()
	review := &ent.SupplierPriceReview{ReleaseID: "release-a", NextCheckAt: &now, Automation: &suppliers.AutomationState{LastSuccess: &now}}
	for _, product := range []*ent.ShopProduct{{State: "archived", CurrentRelease: "release-a"}, {State: "published", CurrentRelease: "release-b"}} {
		view := priceView(review, product, "")
		if view.Automation.NextCheckAt != nil || view.Automation.LastSuccessAt == nil {
			t.Fatal("inactive automatic status must retain history without promising a retry", view)
		}
	}
	if priceView(review, &ent.ShopProduct{State: "paused", CurrentRelease: "release-a"}, "").Automation.NextCheckAt == nil {
		t.Fatal("staff-paused listings still receive supplier checks")
	}
}
