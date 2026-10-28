package shop

import (
	"errors"
	"slices"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

type routingPriceOutcome struct {
	definition   suppliers.RoutingDefinition
	amount, cost string
	status, hold string
	attention    bool
}

// evaluateRoutingPrice retains reviewed requirements and records each excluded
// source honestly. A changed/unknown source never suppresses another fresh one.
// Fixed retail overrides remain intact, including when they require a hold.
func evaluateRoutingPrice(value suppliers.RoutingDefinition, observations []suppliers.Observation, selling string, now time.Time) (routingPriceOutcome, error) {
	quantity, err := RoutingQuantity(value)
	if err != nil {
		return routingPriceOutcome{}, err
	}
	if err = routingObservationsMatch(value, observations, quantity.Min, now); err != nil {
		return routingPriceOutcome{}, err
	}
	next := value
	next.Pricing = &suppliers.RoutingPublicationEvidence{Quantity: quantity.Min, ObservedAt: now, Observations: append([]suppliers.Observation(nil), observations...)}
	out := routingPriceOutcome{definition: next, amount: selling, status: priceCurrent}
	comparison, err := suppliers.PublicationComparison(next)
	if err != nil && !errors.Is(err, suppliers.ErrNoEligibleOffer) {
		return out, err
	}
	for _, observation := range observations {
		if observation.State == suppliers.ObservationReview {
			out.status, out.attention = priceRequirements, true
		}
		if observation.State == suppliers.ObservationUnknown && out.status == priceCurrent {
			out.status = priceCheckFailed
		}
	}
	if len(comparison.Eligible) == 0 {
		out.hold = "unavailable"
		switch out.status {
		case priceRequirements:
			out.hold = priceRequirements
		case priceCheckFailed:
			out.hold = "availability_pending"
		default:
			out.status = priceUnavailable
		}
		return out, nil
	}
	out.cost = string(comparison.HighestCost)
	retail, err := RoutingRetailPreview(value, observations, quantity.Min, now)
	if err != nil {
		// Never lower the recorded cost or silently change a fixed override.
		out.status, out.hold, out.attention = priceRefresh, priceRefresh, true
		return out, nil //nolint:nilerr // Pricing refusal is a persisted purchase hold; returning an error would roll that protective state back.
	}
	out.amount = retail.AmountMinor
	if value.OverrideMinor != "" {
		if out.amount != selling {
			return out, ErrConflict
		}
		old, e := suppliers.PublicationComparison(value)
		if e != nil || !suppliers.Equal(old.HighestCost, comparison.HighestCost) {
			if out.status == priceCurrent {
				out.status = priceOverride
			}
			out.attention = true
		}
	} else if out.amount != selling && !out.attention {
		out.status = priceRepriced
	}
	return out, nil
}

// routingPriceEvidenceEqual ignores read timestamps only. Any actual price,
// eligibility or exclusion change needs new immutable release evidence.
func routingPriceEvidenceEqual(a, b *suppliers.RoutingPublicationEvidence) bool {
	if a == nil || b == nil || !suppliers.Equal(a.Quantity, b.Quantity) || len(a.Observations) != len(b.Observations) {
		return false
	}
	for _, left := range a.Observations {
		i := slices.IndexFunc(b.Observations, func(right suppliers.Observation) bool { return left.CandidateID == right.CandidateID })
		if i < 0 {
			return false
		}
		right := b.Observations[i]
		if left.Revision != right.Revision || left.Preference != right.Preference || left.State != right.State || !suppliers.Equal(left.Quantity, right.Quantity) || left.TotalCost != right.TotalCost && !suppliers.Equal(left.TotalCost, right.TotalCost) {
			return false
		}
	}
	return true
}

// routingReview keeps acknowledged fixed-price baselines and diagnostic history
// across automatic releases. A staff publication deliberately starts anew.
func routingReview(seen routingPriceRead, outcome routingPriceOutcome, previous *ent.SupplierPriceReview, releaseID string, now time.Time) (reviewState, suppliers.AutomationState) {
	state := reviewState{Version: 1, ReleaseID: releaseID, Quantity: string(outcome.definition.Pricing.Quantity), Supplier: outcome.cost, Selling: outcome.amount, Status: outcome.status}
	if comparison, err := suppliers.PublicationComparison(seen.definition); err == nil {
		state.Baseline = string(comparison.HighestCost)
	}
	automation := suppliers.AutomationState{Hold: outcome.hold, Availability: "available", Issue: outcome.status}
	if previous != nil {
		state.Version = previous.Version + 1
		state.RepricedAt, state.FromMinor, state.ToMinor, state.FromTotal, state.ToTotal = previous.RepricedAt, previous.RepricedFromMinor, previous.RepricedToMinor, previous.RepricedFromTotal, previous.RepricedToTotal
	}
	sameRelease := previous != nil && previous.ConnectionID == routingPriceConnection && previous.ReleaseID == seen.releaseID
	if sameRelease {
		state.Baseline = previous.BaselineTotal
		if previous.Automation != nil {
			automation.LastSuccess = previous.Automation.LastSuccess
			automation.LastAction, automation.LastActionAt = previous.Automation.LastAction, previous.Automation.LastActionAt
		}
	}
	if outcome.hold != "" {
		automation.Availability = "unknown"
		if outcome.status == priceUnavailable {
			automation.Availability = "unavailable"
		}
	} else {
		automation.LastSuccess = &now
	}
	if outcome.status == priceCheckFailed {
		state.Failures = 1
		if sameRelease {
			state.Failures = previous.Failures + 1
		}
	}
	attention := outcome.attention || state.Failures >= 3
	if seen.definition.OverrideMinor != "" && outcome.hold == "" && (state.Status == priceCurrent || state.Status == priceOverride) {
		state.Status, attention = priceCurrent, false
		if !suppliers.Equal(suppliers.Decimal(state.Baseline), suppliers.Decimal(outcome.cost)) {
			state.Status, attention = priceOverride, true
		}
	}
	if attention {
		state.Attention, state.DetectedAt = "open", &now
		if sameRelease && previous.Status == state.Status && previous.Attention != "" && previous.SupplierTotal == outcome.cost {
			state.Attention, state.DetectedAt = previous.Attention, previous.DetectedAt
		}
	}
	changedPrice := outcome.amount != seen.value.Variants[0].UnitAmountMinor
	if changedPrice {
		state.RepricedAt, state.FromMinor, state.ToMinor, state.FromTotal, state.ToTotal = &now, seen.value.Variants[0].UnitAmountMinor, outcome.amount, state.Baseline, outcome.cost
	}
	if seen.definition.OverrideMinor == "" && outcome.cost != "" && outcome.hold == "" {
		state.Baseline = outcome.cost
	}
	priorHold := ""
	if sameRelease && previous.Automation != nil {
		priorHold = previous.Automation.Hold
	}
	if priorHold != outcome.hold {
		automation.LastAction, automation.LastActionAt = "purchases_held", &now
		if outcome.hold == "" {
			automation.LastAction = "purchases_resumed"
		}
	} else if changedPrice {
		automation.LastAction, automation.LastActionAt = "price_updated", &now
	}
	automation.Issue = state.Status
	if state.Status == priceCurrent || state.Status == priceRepriced || state.Status == priceUnavailable {
		automation.Issue = ""
	}
	return state, automation
}
