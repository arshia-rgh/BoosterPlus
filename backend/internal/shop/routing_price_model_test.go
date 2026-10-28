package shop

import (
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestRoutingPriceFreshEvidenceExcludesDisabledSourcesAndRetainsFloors(t *testing.T) {
	value := routingDefinitionFixture()
	now := time.Date(2026, time.October, 26, 12, 0, 0, 0, time.UTC)
	observations := routingObservations(value, "1", now)
	observations[1].State, observations[1].TotalCost = suppliers.ObservationPaused, ""
	out, err := evaluateRoutingPrice(value, observations, "1265", now)
	if err != nil || out.amount != "1150" || out.cost != "10.001" || out.hold != "" {
		t.Fatal("disabled Fazer affected active Nexus retail", out, err)
	}
	id := "00000000-0000-4000-8000-000000000101"
	floor := discounts.RoutingSupplierFloor(&ent.SupplierRoutingBinding{ID: id, ReleaseID: &id, Data: &out.definition})
	if floor.Unreadable || floor.Minor != 1001 {
		t.Fatal("discount floor used stale imported cost", floor)
	}
	observations[0].TotalCost = "10.002"
	changed, err := evaluateRoutingPrice(out.definition, observations, out.amount, now)
	if err != nil || changed.amount != out.amount || routingPriceEvidenceEqual(out.definition.Pricing, changed.definition.Pricing) {
		t.Fatal("same rounded retail lost changed cost evidence", err)
	}
	observations[0].State, observations[0].TotalCost = suppliers.ObservationReview, ""
	held, err := evaluateRoutingPrice(out.definition, observations, out.amount, now)
	if err != nil || held.hold != priceRequirements || held.amount != out.amount {
		t.Fatal("all excluded must hold without fabricating price", held, err)
	}
	observations[0].State, observations[0].TotalCost = suppliers.ObservationAvailable, "10.001"
	observations[1].State = suppliers.ObservationUnknown
	usable, err := evaluateRoutingPrice(out.definition, observations, out.amount, now)
	if err != nil || usable.hold != "" || usable.amount != out.amount {
		t.Fatal("unknown disabled source suppressed verified alternative", err)
	}
}

func TestRoutingPriceFixedOverrideIsNeverChangedOrSoldBelowCost(t *testing.T) {
	value := routingDefinitionFixture()
	value.OverrideMinor = "1500"
	now := time.Date(2026, time.October, 26, 12, 0, 0, 0, time.UTC)
	observations := routingObservations(value, "1", now)
	out, err := evaluateRoutingPrice(value, observations, "1500", now)
	if err != nil || out.amount != "1500" || out.status != priceOverride || !out.attention || out.hold != "" {
		t.Fatal("fixed override was changed or lacked alert", out, err)
	}
	observations[1].TotalCost = "15.01"
	held, err := evaluateRoutingPrice(out.definition, observations, "1500", now)
	if err != nil || held.amount != "1500" || held.hold != priceRefresh || held.cost != "15.01" {
		t.Fatal("fixed below-cost offer was sold or repriced", held, err)
	}
	if !routingDefinitionEqual(&value, &out.definition) {
		t.Fatal("display evidence changed reviewed mapping authority")
	}
	out.definition.Candidates = append([]suppliers.RoutingCandidate(nil), value.Candidates...)
	out.definition.Candidates[0].Revision++
	if routingDefinitionEqual(&value, &out.definition) {
		t.Fatal("reviewed candidate revision ignored")
	}
}

func TestRoutingReviewPreservesFixedBaselineAcknowledgementAndPriceHistory(t *testing.T) {
	value := routingDefinitionFixture()
	value.OverrideMinor = "1500"
	now := time.Date(2026, time.October, 26, 12, 0, 0, 0, time.UTC)
	observations := routingObservations(value, "1", now)
	initial, err := evaluateRoutingPrice(value, observations, "1500", now)
	if err != nil {
		t.Fatal(err)
	}
	seen := routingPriceRead{releaseID: "release-1", definition: initial.definition, value: Definition{Variants: []Variant{{UnitAmountMinor: "1500"}}}}
	observations[1].TotalCost = "12"
	changed, err := evaluateRoutingPrice(seen.definition, observations, "1500", now)
	if err != nil {
		t.Fatal(err)
	}
	state, automation := routingReview(seen, changed, nil, "release-2", now)
	if state.Status != priceOverride || state.Attention != "open" || state.Baseline != "11.001" || state.Supplier != "12" || automation.Hold != "" {
		t.Fatal("fixed drift lost its review baseline", state)
	}
	previous := &ent.SupplierPriceReview{ConnectionID: routingPriceConnection, ReleaseID: "release-2", Version: state.Version, Status: state.Status, Attention: state.Attention, BaselineTotal: state.Baseline, SupplierTotal: state.Supplier, DetectedAt: state.DetectedAt, Automation: &automation}
	seen.releaseID, seen.definition = "release-2", changed.definition
	unchanged, err := evaluateRoutingPrice(seen.definition, observations, "1500", now.Add(time.Second))
	if err != nil {
		t.Fatal(err)
	}
	state, _ = routingReview(seen, unchanged, previous, "release-2", now.Add(time.Second))
	if state.Status != priceOverride || state.Attention != "open" || state.DetectedAt != previous.DetectedAt {
		t.Fatal("unchanged fixed drift silently dismissed", state)
	}
	previous.Status, previous.Attention, previous.BaselineTotal = priceCurrent, "acknowledged", "12"
	state, _ = routingReview(seen, unchanged, previous, "release-2", now.Add(2*time.Second))
	if state.Status != priceCurrent || state.Attention != "" || state.Baseline != "12" {
		t.Fatal("acknowledged fixed baseline reopened", state)
	}
	previous.BaselineTotal = "11.001"
	observations[1].TotalCost = "11.001"
	restored, err := evaluateRoutingPrice(seen.definition, observations, "1500", now.Add(2*time.Second))
	if err != nil {
		t.Fatal(err)
	}
	state, _ = routingReview(seen, restored, previous, "release-3", now.Add(2*time.Second))
	if state.Status != priceCurrent || state.Attention != "" || state.Baseline != "11.001" {
		t.Fatal("return to acknowledged baseline reopened a resolved warning", state)
	}
	previous.BaselineTotal = "12"
	seen.definition.OverrideMinor = ""
	unchanged.definition.OverrideMinor = ""
	unchanged.amount, unchanged.status = "1380", priceRepriced
	state, _ = routingReview(seen, unchanged, previous, "release-3", now.Add(3*time.Second))
	if state.RepricedAt == nil || state.FromMinor != "1500" || state.ToMinor != "1380" || state.Baseline != "12" {
		t.Fatal("automatic price history missing", state)
	}
}
