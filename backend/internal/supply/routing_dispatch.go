package supply

import (
	"context"
	"slices"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

const routingLease = 3 * time.Minute

// RoutePaid chooses once after authoritative payment allocation. Only GET quote
// calls occur here; the selected purchase is committed before its dispatch job.
// A replay never compares suppliers again and cannot replace the chosen route.
func (s *Purchaser) RoutePaid(ctx context.Context, id string) error {
	if !validID(id) {
		return ErrInvalid
	}
	var plan *ent.SupplierRoutingPlan
	var allowed []bool
	restricted := false
	lease, claimed := uuid.NewString(), false
	err := s.transaction(ctx, func(tx *ent.Tx) error {
		var e error
		plan, e = tx.SupplierRoutingPlan.Get(ctx, id)
		if e != nil {
			return e
		}
		selected, e := routingPlanAuthority(ctx, tx, plan)
		if e != nil {
			return e
		}
		if selected != nil {
			return scheduleDispatch(ctx, tx, selected)
		}
		if plan.State != "awaiting_payment" && plan.State != "checking" {
			return nil
		}
		if plan.LeaseUntil != nil && plan.LeaseUntil.After(s.now()) {
			return ErrConflict
		}
		if e = paidRouting(ctx, tx, plan); e != nil {
			return e
		}
		allowed, e = s.routingSelectable(ctx, tx, *plan.Data)
		if e != nil {
			return e
		}
		issue, e := s.routingNoEligibleIssue(ctx, tx, *plan.Data)
		if e != nil {
			return e
		}
		restricted = issue == "eligibility_review"
		if !slices.Contains(allowed, true) {
			// No permitted offer is proven eligible for this customer's accepted
			// terms. Staff resolve it; nothing is guessed or purchased.
			return holdRoutingTx(ctx, tx, plan, issue, s.now())
		}
		plan, e = tx.SupplierRoutingPlan.UpdateOne(plan).SetState("checking").SetLeaseOwner(lease).SetLeaseUntil(s.now().Add(routingLease)).AddVersion(1).SetUpdatedAt(s.now()).Save(ctx)
		claimed = e == nil
		return e
	})
	if err != nil || !claimed {
		return err
	}
	value := plan.Data
	definition := suppliers.RoutingDefinition{Identity: value.Identity, Fields: value.Fields, Candidates: value.Candidates, MarkupBPS: value.MarkupBPS, OverrideMinor: value.OverrideMinor}
	observations, err := s.ObserveEligibleOffers(ctx, definition, value.Quantity, allowed)
	if err != nil {
		return s.holdRouting(ctx, plan.ID, lease, "source_check_unavailable")
	}
	chosen, err := routingChoice(*value, observations, s.now())
	if err != nil {
		if restricted {
			// An offer was skipped only because its restrictions could not be
			// proven for this customer; staff must review eligibility.
			return s.holdRouting(ctx, plan.ID, lease, "eligibility_review")
		}
		return s.holdRouting(ctx, plan.ID, lease, "source_review")
	}
	return s.transaction(ctx, func(tx *ent.Tx) error {
		current, e := tx.SupplierRoutingPlan.Get(ctx, id)
		if e != nil {
			return e
		}
		if current.State != "checking" || current.Version != plan.Version || current.LeaseOwner != lease || current.LeaseUntil == nil || !current.LeaseUntil.After(s.now()) {
			return ErrConflict
		}
		selected, e := routingPlanAuthority(ctx, tx, current)
		if e != nil {
			return e
		}
		if selected != nil {
			return ErrConflict
		}
		if e = paidRouting(ctx, tx, current); e != nil {
			return e
		}
		nowAllowed, e := s.routingSelectable(ctx, tx, *current.Data)
		if e != nil {
			return e
		}
		for i, active := range nowAllowed {
			if active != allowed[i] {
				return holdRoutingTx(ctx, tx, current, "source_permission_changed", s.now())
			}
		}
		decision, e := routingChoice(*current.Data, observations, s.now())
		if e != nil || !routingEqual(decision, chosen) {
			return holdRoutingTx(ctx, tx, current, "source_review", s.now())
		}
		return s.persistRoutingSelection(ctx, tx, current, chosen, observations)
	})
}

// routingSelectable combines current purchase permission with offer
// eligibility: an offer whose restrictions go beyond the public terms the
// customer accepted is never selected automatically.
func (s *Purchaser) routingSelectable(ctx context.Context, tx *ent.Tx, value suppliers.RoutingSnapshot) ([]bool, error) {
	allowed, err := s.routingAllowed(ctx, tx, value.Candidates)
	if err != nil {
		return nil, err
	}
	for i, candidate := range value.Candidates {
		allowed[i] = allowed[i] && suppliers.OfferEligible(value.Identity, candidate.Mapping.Identity)
	}
	return allowed, nil
}

// routingNoEligibleIssue reports eligibility_review when a currently
// permitted offer is excluded only by its restrictions.
func (s *Purchaser) routingNoEligibleIssue(ctx context.Context, tx *ent.Tx, value suppliers.RoutingSnapshot) (string, error) {
	permitted, err := s.routingAllowed(ctx, tx, value.Candidates)
	if err != nil {
		return "", err
	}
	for i, candidate := range value.Candidates {
		if permitted[i] && !suppliers.OfferEligible(value.Identity, candidate.Mapping.Identity) {
			return "eligibility_review", nil
		}
	}
	return "no_permitted_source", nil
}

func routingChoice(value suppliers.RoutingSnapshot, observations []suppliers.Observation, now time.Time) (suppliers.Observation, error) {
	if len(observations) != len(value.Candidates) {
		return suppliers.Observation{}, suppliers.ErrEvidence
	}
	for i, observation := range observations {
		candidate := value.Candidates[i]
		if observation.CandidateID != candidate.LinkID || observation.Revision != candidate.Revision || observation.Preference != candidate.Preference || !suppliers.Equal(observation.Quantity, value.Quantity) || observation.State == suppliers.ObservationUnknown || observation.State == suppliers.ObservationReview {
			return suppliers.Observation{}, suppliers.ErrEvidence
		}
		// Comparing an expired cheap offer with a newer expensive one would silently
		// change the routing decision. Every observation must belong to this fresh
		// comparison, including confirmed unavailable and permission-paused entries.
		if observation.ObservedAt.IsZero() || observation.ObservedAt.After(now) || !observation.ExpiresAt.After(now) || !observation.ExpiresAt.After(observation.ObservedAt) || observation.ExpiresAt.Sub(observation.ObservedAt) > 2*time.Minute {
			return suppliers.Observation{}, suppliers.ErrEvidence
		}
	}
	chosen, err := suppliers.CheapestWithinCeiling(observations, value.MaximumCost, now)
	if err != nil {
		return suppliers.Observation{}, err
	}
	if err = suppliers.CheckSelectedOffer(chosen, chosen.CandidateID, chosen.Revision, value.Quantity, value.MaximumCost, value.AmountMinor, now); err != nil {
		return suppliers.Observation{}, err
	}
	return chosen, nil
}

func (s *Purchaser) holdRouting(ctx context.Context, id, lease, issue string) error {
	return s.transaction(ctx, func(tx *ent.Tx) error {
		row, err := tx.SupplierRoutingPlan.Get(ctx, id)
		if err != nil {
			return err
		}
		if row.State != "checking" || row.LeaseOwner != lease || row.SelectedPurchaseID != nil {
			return ErrConflict
		}
		return holdRoutingTx(ctx, tx, row, issue, s.now())
	})
}

func holdRoutingTx(ctx context.Context, tx *ent.Tx, row *ent.SupplierRoutingPlan, issue string, now time.Time) error {
	if _, err := tx.SupplierRoutingPlan.UpdateOne(row).SetState("held").SetIssue(issue).SetLeaseOwner("").ClearLeaseUntil().AddVersion(1).SetUpdatedAt(now).Save(ctx); err != nil {
		return err
	}
	return audit(ctx, tx, "", row.ID, "routing_held", row.Version+1, now)
}

func (s *Purchaser) persistRoutingSelection(ctx context.Context, tx *ent.Tx, plan *ent.SupplierRoutingPlan, chosen suppliers.Observation, observations []suppliers.Observation) error {
	var candidate *suppliers.RoutingCandidate
	for i := range plan.Data.Candidates {
		item := &plan.Data.Candidates[i]
		if item.LinkID == chosen.CandidateID && item.Revision == chosen.Revision {
			candidate = item
			break
		}
	}
	if candidate == nil {
		return ErrConflict
	}
	// The unselected plan's encrypted bundle has its own scope. Never pass it to
	// the purchase worker or reuse its resource ID after selecting a source.
	values, err := s.inputs(ctx, tx, &ent.SupplierPurchase{ID: plan.ID, UserID: plan.UserID, InputSecretID: plan.InputSecretID}, plan.Data.Fields)
	if err != nil {
		return holdRoutingTx(ctx, tx, plan, "recipient_review", s.now())
	}
	defer clear(values)
	mapped, err := suppliers.MapInputs(candidate.Mapping, plan.Data.Fields, values)
	if err != nil {
		return holdRoutingTx(ctx, tx, plan, "recipient_review", s.now())
	}
	defer clear(mapped)
	id, now := uuid.NewString(), s.now().UTC().Truncate(time.Microsecond)
	secretID, err := s.seal(ctx, tx, id, plan.UserID, "supplier_input", mapped, now.Add(7*24*time.Hour))
	if err != nil {
		return err
	}
	binding := candidate.Mapping.Binding
	row, err := tx.SupplierPurchase.Create().SetID(id).SetAttemptID(id).SetOrderID(plan.OrderID).SetContractID(plan.ContractID).SetUserID(plan.UserID).SetConnectionID(string(binding.Connection)).SetMerchantID(binding.MerchantID).SetProduct(&binding.Product).SetOfferID(binding.OfferID).SetQuantity(string(plan.Data.Quantity)).SetMaximumCost(string(plan.Data.MaximumCost)).SetAmountMinor(plan.Data.AmountMinor).SetInputSecretID(secretID).SetNextCheck(now).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		return err
	}
	if _, err = tx.SupplierAttempt.Create().SetID(id).SetPurchaseID(id).SetConnectionID(row.ConnectionID).SetNumber(1).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err != nil {
		return err
	}
	selection := &suppliers.RouteSelection{CandidateID: chosen.CandidateID, Revision: chosen.Revision, Reason: "lowest_available_cost", Chosen: chosen, Compared: observations}
	// Conditional on the version this selection was checked against, so a
	// concurrent staff resolution of the same plan always wins or aborts this.
	count, err := tx.SupplierRoutingPlan.Update().Where(supplierroutingplan.IDEQ(plan.ID), supplierroutingplan.VersionEQ(plan.Version)).SetState("selected").SetSelectedPurchaseID(id).SetSelection(selection).SetSelectedAt(now).SetLeaseOwner("").ClearLeaseUntil().SetIssue("").AddVersion(1).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		return err
	}
	if count != 1 {
		return ErrConflict
	}
	if err = audit(ctx, tx, "", plan.ID, "routing_selected", plan.Version+1, now); err != nil {
		return err
	}
	return scheduleDispatch(ctx, tx, row)
}
