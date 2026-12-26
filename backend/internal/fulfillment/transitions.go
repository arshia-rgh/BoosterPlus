package fulfillment

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/servicecase"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/availabilityevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownerevents"
)

func handoffValidation(row *ent.Order, work *ent.Fulfillment) (catalog.Validation, error) {
	release, _, answers, err := definition(row)
	if err != nil {
		return catalog.Validation{}, err
	}
	extra, err := decode[catalog.Answers](work.Answers)
	if err != nil {
		return catalog.Validation{}, err
	}
	for key, value := range extra {
		answers[key] = value
	}
	return catalog.ValidateFulfillmentDetails(release, row.Service, row.PackageKey, row.VariantKey, answers), nil
}

// startPrerequisites reports the first unmet prerequisite, or "ready".
func (s *Store) startPrerequisites(ctx context.Context, c *ent.Client, row *ent.Order, work *ent.Fulfillment) (string, error) {
	blockers, err := s.startChecks(ctx, c, row, work)
	if err != nil {
		return "", err
	}
	if len(blockers) > 0 {
		return blockers[0].Requirement, blockers[0].err()
	}
	return "ready", nil
}

func (s *Store) canStart(ctx context.Context, c *ent.Client, row *ent.Order, work *ent.Fulfillment) error {
	_, err := s.startPrerequisites(ctx, c, row, work)
	return err
}

// Transition guards execution changes and reserves final completion for admins.
func (s *Store) Transition(ctx context.Context, p *identity.Principal, id, audience, action string, input Update) (View, error) {
	if audience != "admin" && audience != "booster" {
		return View{}, identity.ErrForbidden
	}
	if !bounded(input.Note, 1, 2000) || input.Version < 1 || input.Version >= 2147483646 || input.Progress < 0 || input.Progress > 99 {
		return View{}, ErrInvalid
	}
	if action != "estimate" && (input.EstimatedStart != nil || input.EstimatedFinish != nil) {
		return View{}, ErrInvalid
	}
	if action != "progress" && input.Progress != 0 {
		return View{}, ErrInvalid
	}
	var result View
	err := s.auth.AuthorizedTransaction(ctx, p, audience, audience == "admin", func(tx *ent.Tx, current *identity.Principal) error {
		row, e := paid(ctx, tx.Client(), id)
		if e != nil {
			return e
		}
		work, e := record(ctx, tx.Client(), id)
		if e != nil {
			return e
		}
		if e = authority(current, row, work, audience); e != nil {
			return e
		}
		if !active(row) || work.Version != input.Version || row.Version != input.OrderVersion || row.Version >= 2147483646 {
			return ErrConflict
		}
		if action == "progress" || action == "submit_completion" || action == "approve_completion" {
			if payErr := requireAcceptedPay(ctx, tx, row, work); payErr != nil {
				if errors.Is(payErr, ErrConflict) {
					return &Blocked{Requirement: requirePay}
				}
				return payErr
			}
			blocked, caseErr := tx.ServiceCase.Query().Where(servicecase.ActiveOrderIDEQ(row.ID)).Exist(ctx)
			if caseErr != nil {
				return caseErr
			}
			if blocked {
				return &Blocked{Requirement: requireCase}
			}
		}
		now := s.now().UTC()
		change := tx.Fulfillment.UpdateOneID(work.ID).AddVersion(1).SetCurrentNote(input.Note).SetUpdatedAt(now)
		next := row.State
		switch action {
		case "start", "resume":
			if (action == "start" && row.State != order.StateQueued) || (action == "resume" && row.State != order.StateOnHold) {
				return ErrConflict
			}
			if e = s.canStart(ctx, tx.Client(), row, work); e != nil {
				return e
			}
			next = order.StateInProgress
		case "hold":
			if row.State == order.StateOnHold {
				return ErrConflict
			}
			// A booster who has not accepted the pay has not taken the job yet.
			// Once work has started they can always pause, even during an amendment.
			if audience == "booster" && row.State == order.StateQueued {
				if payErr := requireAcceptedPay(ctx, tx, row, work); payErr != nil {
					if errors.Is(payErr, ErrConflict) {
						return &Blocked{Requirement: requirePay}
					}
					return payErr
				}
			}
			next = order.StateOnHold
			change.SetCompletionPending(false)
		case "progress":
			if row.State != order.StateInProgress || work.CompletionPending {
				return ErrConflict
			}
			change.SetProgress(input.Progress)
		case "submit_completion":
			if row.State != order.StateInProgress || work.CompletionPending {
				return ErrConflict
			}
			change.SetCompletionPending(true)
		case "approve_completion":
			if audience != "admin" {
				return identity.ErrForbidden
			}
			if row.State != order.StateInProgress || !work.CompletionPending {
				return ErrConflict
			}
			if e = s.cancelBookingsInTx(ctx, tx, current, row.ID, "Order completed; future sessions closed."); e != nil {
				return e
			}
			next = order.StateCompleted
			if e = approveCurrentPayWork(ctx, tx, current, row.ID, input.Note, now); e != nil {
				return e
			}
			change.SetProgress(100).SetCompletionPending(false).AddAccessVersion(1)
			if e = s.revokeInTx(ctx, tx, current, row, "completed"); e != nil {
				return e
			}
			if _, e = tx.OrderContract.UpdateOneID(row.CurrentContract).SetCapacityHeld(false).Save(ctx); e != nil {
				return e
			}
			if e = availabilityevents.Changed(ctx, tx, row.GameID); e != nil {
				return e
			}
		case "return_completion":
			if audience != "admin" {
				return identity.ErrForbidden
			}
			if !work.CompletionPending {
				return ErrConflict
			}
			change.SetCompletionPending(false)
		case "estimate":
			if audience != "admin" {
				return identity.ErrForbidden
			}
			if input.EstimatedStart == nil || input.EstimatedFinish == nil || input.EstimatedStart.Before(now) || input.EstimatedFinish.Before(*input.EstimatedStart) || input.EstimatedFinish.After(now.Add(366*24*time.Hour)) {
				return ErrInvalid
			}
			change.SetEstimatedStart(*input.EstimatedStart).SetEstimatedFinish(*input.EstimatedFinish).ClearForecast()
		default:
			return ErrInvalid
		}
		work, e = change.Save(ctx)
		if e != nil {
			return e
		}
		advance := tx.Order.UpdateOneID(row.ID).AddVersion(1).SetState(next).SetUpdatedAt(now)
		if next != row.State {
			advance.SetStateChangedAt(now)
		}
		row, e = advance.Save(ctx)
		if e != nil {
			return e
		}
		if e = audit(ctx, tx, current, row, action, input.Note, now); e != nil {
			return e
		}
		if action == "approve_completion" {
			if e = ownerevents.OrderCompleted(ctx, tx, row.ID); e != nil {
				return e
			}
		}
		result, e = s.detail(ctx, tx.Client(), row, work, audience)
		return e
	})
	return result, err
}

// SaveHandoff validates only later-stage inputs against the immutable purchased release.
func (s *Store) SaveHandoff(ctx context.Context, p *identity.Principal, id string, input Handoff) (View, error) {
	if input.Version < 1 || input.Version >= 2147483646 || len(input.Answers) > 40 {
		return View{}, ErrInvalid
	}
	var result View
	err := s.auth.AuthorizedTransaction(ctx, p, "account", false, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := paid(ctx, tx.Client(), id)
		if e != nil {
			return e
		}
		work, e := record(ctx, tx.Client(), id)
		if e != nil {
			return e
		}
		if e = authority(current, row, work, "account"); e != nil {
			return e
		}
		if row.State == order.StateInProgress {
			return ErrDetailsLocked
		}
		if !active(row) || work.Version != input.Version || row.Version != input.OrderVersion || row.Version >= 2147483646 {
			return ErrConflict
		}
		_, service, _, e := definition(row)
		if e != nil {
			return e
		}
		allowed := map[string]bool{}
		for _, field := range service.Fields {
			if field.Stage == "fulfillment" {
				allowed[field.Key] = true
			}
		}
		for key := range input.Answers {
			if !allowed[key] {
				return ErrInvalid
			}
		}
		data, e := document(input.Answers)
		if e != nil {
			return e
		}
		previous := work.Answers
		work.Answers = data
		validated, e := handoffValidation(row, work)
		if e != nil {
			return e
		}
		if len(validated.Issues) > 0 {
			return &catalog.Invalid{Issues: validated.Issues}
		}
		normalized := catalog.Answers{}
		for key, value := range validated.Answers {
			if allowed[key] {
				normalized[key] = value
			}
		}
		data, e = document(normalized)
		if e != nil {
			return e
		}
		changed := changedLabels(service, previous, data)
		if len(changed) == 0 {
			work.Answers = previous
			result, e = s.detail(ctx, tx.Client(), row, work, "account")
			return e
		}
		now := s.now().UTC()
		work, e = tx.Fulfillment.UpdateOneID(work.ID).AddVersion(1).SetAnswers(data).SetUpdatedAt(now).Save(ctx)
		if e != nil {
			return e
		}
		row, e = tx.Order.UpdateOneID(row.ID).AddVersion(1).SetUpdatedAt(now).Save(ctx)
		if e != nil {
			return e
		}
		if e = audit(ctx, tx, current, row, "handoff_updated", "Details updated: "+strings.Join(changed, ", ")+".", now); e != nil {
			return e
		}
		result, e = s.detail(ctx, tx.Client(), row, work, "account")
		return e
	})
	return result, err
}
