package fulfillment

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/booking"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversationform"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/orderevent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/secretbundle"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/servicecase"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/chataccess"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orderstate"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

// Requirements a start or resume can wait on, in the order they are checked.
const (
	requirePay     = "pay_agreement"
	requireCase    = "service_hold"
	requireDetails = "details"
	requireAccess  = "game_access"
	requireSession = "confirmed_session"
)

// Blocked names an unmet prerequisite, so a client can state the fix instead of
// asking for a refresh. It still reads as a conflict to existing callers.
type Blocked struct {
	Requirement string
	Issues      []catalog.Issue
}

func (e *Blocked) Error() string { return "work blocked: " + e.Requirement }

// Unwrap keeps every existing conflict check working.
func (e *Blocked) Unwrap() error { return ErrConflict }

func (e *Blocked) code() string {
	switch e.Requirement {
	case requirePay:
		return "work_needs_pay_agreement"
	case requireCase:
		return "work_service_hold"
	case requireDetails:
		return "work_needs_details"
	case requireAccess:
		return "work_needs_game_access"
	case requireSession:
		return "work_needs_confirmed_session"
	}
	return "fulfillment_conflict"
}

// codedConflict is a conflict with its own stable code.
type codedConflict string

func (e codedConflict) Error() string { return "fulfillment conflict: " + string(e) }

// Unwrap keeps every existing conflict check working.
func (e codedConflict) Unwrap() error { return ErrConflict }

// Conflicts a person can act on. A plain ErrConflict means stale data only.
var (
	ErrDetailsLocked       error = codedConflict("work_details_locked")
	ErrBookingSlotTaken    error = codedConflict("booking_slot_taken")
	ErrBookingAvailability error = codedConflict("booking_availability_off")
	ErrBookingProposals    error = codedConflict("booking_too_many_proposals")
	ErrBoosterIneligible   error = codedConflict("booster_not_eligible")
	ErrPayChanged          error = codedConflict("pay_offer_changed")
	ErrPayFinalNotAllowed  error = codedConflict("pay_final_not_allowed")
	ErrPayNoAgreement      error = codedConflict("pay_not_agreed")
	ErrPayCaseOpen         error = codedConflict("pay_case_open")
)

// StartBlocker is one unmet prerequisite. It never carries submitted values.
type StartBlocker struct {
	Requirement string   `json:"requirement"`
	State       string   `json:"state,omitempty"`
	Fields      []string `json:"fields,omitempty"`
	Reason      string   `json:"reason,omitempty"`
	FormID      string   `json:"form_id,omitempty"`
	issues      []catalog.Issue
}

// Sub-states that decide who acts next on a blocker.
const (
	payAbsent       = "missing"
	payProposed     = "proposed"
	payDeclined     = "declined"
	accessNoForm    = "no_form"
	accessFormSent  = "form_sent"
	accessExpired   = "expired"
	accessUnbound   = "unbound_form"
	sessionNone     = "none_proposed"
	sessionProposed = "proposed"
)

// payDeclineFixed is stored when a booster declines without giving a reason.
const payDeclineFixed = "The named booster declined this pay revision."

// maxChangedLabels keeps the audit sentence inside the order event message limit.
const maxChangedLabels = 1500

// startChecks runs every start and resume prerequisite and reports them all.
// Mutations and read models share it, so they cannot disagree.
func (s *Store) startChecks(ctx context.Context, c *ent.Client, row *ent.Order, work *ent.Fulfillment) ([]StartBlocker, error) {
	result := []StartBlocker{}
	state, agreement, err := payBlock(ctx, c, row, work)
	if err != nil {
		return nil, err
	}
	if state != "" {
		blocker := StartBlocker{Requirement: requirePay, State: state}
		if state == payDeclined {
			if blocker.Reason, err = declineReason(ctx, c, agreement); err != nil {
				return nil, err
			}
		}
		result = append(result, blocker)
	}
	held, err := c.ServiceCase.Query().Where(servicecase.ActiveOrderIDEQ(row.ID)).Exist(ctx)
	if err != nil {
		return nil, err
	}
	if held {
		result = append(result, StartBlocker{Requirement: requireCase})
	}
	validated, err := handoffValidation(row, work)
	if err != nil {
		return nil, err
	}
	if len(validated.Issues) > 0 {
		_, service, _, e := definition(row)
		if e != nil {
			return nil, e
		}
		result = append(result, StartBlocker{Requirement: requireDetails, Fields: catalog.FulfillmentFieldLabels(service, validated.Issues), issues: validated.Issues})
	}
	if work.Mode == "account" {
		blocker, e := s.accessBlock(ctx, c, row, work)
		if e != nil {
			return nil, e
		}
		if blocker != nil {
			result = append(result, *blocker)
		}
	}
	if work.Mode == "together" {
		confirmed, e := c.Booking.Query().Where(booking.OrderIDEQ(row.ID), booking.AssignedIDEQ(work.AssignedID), booking.StateEQ(booking.StateConfirmed), booking.EndsAtGT(s.now())).Exist(ctx)
		if e != nil {
			return nil, e
		}
		if !confirmed {
			proposed, e := c.Booking.Query().Where(booking.OrderIDEQ(row.ID), booking.AssignedIDEQ(work.AssignedID), booking.StateEQ(booking.StateProposed), booking.StartsAtGT(s.now())).Exist(ctx)
			if e != nil {
				return nil, e
			}
			state := sessionNone
			if proposed {
				state = sessionProposed
			}
			result = append(result, StartBlocker{Requirement: requireSession, State: state})
		}
	}
	return result, nil
}

// accessBlock distinguishes an unsent form from an unanswered or expired one.
// Only a form bound to the current booster counts, because booster_id is immutable.
func (s *Store) accessBlock(ctx context.Context, c *ent.Client, row *ent.Order, work *ent.Fulfillment) (*StartBlocker, error) {
	now := s.now()
	ok, err := c.SecretBundle.Query().Where(secretbundle.PurposeEQ(secretbundle.PurposeGameAccess), secretbundle.ResourceIDEQ(row.ID), secretbundle.OwnerIDEQ(row.UserID), secretbundle.StateEQ(secretbundle.StateActive), secretbundle.ExpiresAtGT(now)).Exist(ctx)
	if err != nil {
		return nil, err
	}
	if ok {
		return nil, nil
	}
	_, err = chataccess.Receipt(ctx, c, "game_access", row.ID, row.UserID, work.AssignedID, time.Time{}, now)
	if err == nil {
		return nil, nil
	}
	if !ent.IsNotFound(err) {
		return nil, err
	}
	forms, err := c.ConversationForm.Query().Where(conversationform.PurposeEQ(conversationform.PurposeGameAccess), conversationform.ResourceIDEQ(row.ID), conversationform.StateIn(conversationform.StateOpen, conversationform.StateAnswered)).Order(ent.Desc(conversationform.FieldCreatedAt)).Limit(50).All(ctx)
	if err != nil {
		return nil, err
	}
	blocker := &StartBlocker{Requirement: requireAccess, State: accessNoForm}
	for _, form := range forms {
		bound := form.BoosterID == work.AssignedID
		live := form.ExpiresAt.After(now)
		switch {
		case bound && live && form.State == conversationform.StateOpen:
			blocker.State, blocker.FormID = accessFormSent, form.ID
			return blocker, nil
		case bound && (!live || form.State == conversationform.StateAnswered):
			blocker.State = accessExpired
		case !bound && live && blocker.State == accessNoForm:
			blocker.State = accessUnbound
		}
	}
	if blocker.State == accessNoForm {
		expired, e := c.SecretBundle.Query().Where(secretbundle.PurposeEQ(secretbundle.PurposeGameAccess), secretbundle.ResourceIDEQ(row.ID), secretbundle.OwnerIDEQ(row.UserID), secretbundle.StateEQ(secretbundle.StateActive)).Exist(ctx)
		if e != nil {
			return nil, e
		}
		if expired {
			blocker.State = accessExpired
		}
	}
	return blocker, nil
}

func (b StartBlocker) err() error {
	return &Blocked{Requirement: b.Requirement, Issues: b.issues}
}

func payBlock(ctx context.Context, db walletledger.DB, row *ent.Order, work *ent.Fulfillment) (string, string, error) {
	assignment, err := currentPayAssignment(ctx, db, row.ID)
	if err != nil {
		return "", "", err
	}
	if assignment == nil {
		legacy, e := legacyPayAssignment(ctx, db, row.ID)
		if e != nil {
			return "", "", e
		}
		if legacy {
			return "", "", nil
		}
		return payAbsent, "", nil
	}
	if assignment.boosterID != work.AssignedID {
		return payAbsent, "", nil
	}
	agreement, err := payAgreementByID(ctx, db, assignment.agreementID)
	if err != nil {
		return "", "", err
	}
	switch {
	case agreement.assignmentID != assignment.id:
		return payAbsent, "", nil
	case agreement.State == "proposed":
		return payProposed, agreement.ID, nil
	case agreement.State == "declined":
		return payDeclined, agreement.ID, nil
	case agreement.State != "accepted" || agreement.NetMinor == "0":
		return payAbsent, agreement.ID, nil
	}
	return "", agreement.ID, nil
}

func declineReason(ctx context.Context, db walletledger.DB, agreement string) (string, error) {
	var detail string
	err := walletledger.One(ctx, db, "SELECT detail FROM booster_pay_events WHERE agreement_id=? AND action='declined' ORDER BY created_at DESC,id DESC LIMIT 1", []any{agreement}, &detail)
	if errors.Is(err, sql.ErrNoRows) || detail == payDeclineFixed {
		return "", nil
	}
	return detail, err
}

// Customer next-step codes. Unaccepted pay reads as team_working, so a customer
// response can never reveal pay state.
const (
	nextAddDetails   = "add_details"
	nextCompleteForm = "complete_access_form"
	nextAwaitForm    = "await_access_form"
	nextPropose      = "propose_session"
	nextProposed     = "session_proposed"
	nextTeamWorking  = "team_working"
	nextNone         = "none"
)

// NextStep tells a customer what is theirs to do. Staff never receive it.
type NextStep struct {
	Code     string   `json:"code"`
	FormID   string   `json:"form_id,omitempty"`
	Fields   []string `json:"fields,omitempty"`
	CaseOpen bool     `json:"case_open,omitempty"`
}

func (s *Store) customerNext(ctx context.Context, c *ent.Client, row *ent.Order, work *ent.Fulfillment) (*NextStep, error) {
	if !active(row) {
		return &NextStep{Code: nextNone}, nil
	}
	blockers, err := s.startChecks(ctx, c, row, work)
	if err != nil {
		return nil, err
	}
	for _, blocker := range blockers {
		if blocker.Requirement == requireCase {
			return &NextStep{Code: nextTeamWorking, CaseOpen: true}, nil
		}
	}
	if row.State == order.StateInProgress {
		return &NextStep{Code: nextTeamWorking}, nil
	}
	for _, blocker := range blockers {
		switch blocker.Requirement {
		case requireDetails:
			return &NextStep{Code: nextAddDetails, Fields: blocker.Fields}, nil
		case requireAccess:
			if blocker.State == accessFormSent {
				return &NextStep{Code: nextCompleteForm, FormID: blocker.FormID}, nil
			}
			return &NextStep{Code: nextAwaitForm}, nil
		case requireSession:
			if blocker.State == sessionProposed {
				return &NextStep{Code: nextProposed}, nil
			}
			return &NextStep{Code: nextPropose}, nil
		}
	}
	return &NextStep{Code: nextTeamWorking}, nil
}

// LastChange is the latest update, for screens with no events route. Notes on
// these events are already customer-visible; pay never enters the order event log.
type LastChange struct {
	Action    string    `json:"action"`
	FromState string    `json:"from_state,omitempty"`
	ToState   string    `json:"to_state,omitempty"`
	Note      string    `json:"note"`
	ByKind    string    `json:"by_kind"`
	ByLabel   string    `json:"by_label"`
	At        time.Time `json:"at"`
}

var updateActions = []string{"assigned", "reassigned", "start", "resume", "hold", "progress", "submit_completion", "approve_completion", "return_completion", "estimate", "case_opened", "case_resolved", "payment_reversed"}

// boosterSafeUpdates replace system events about a customer's case or payment.
// A booster learns that work is affected, never why.
var boosterSafeUpdates = map[string]struct{ action, note string }{
	"case_opened":      {"review_hold", "Work is on hold while PLAYORA reviews this order."},
	"case_resolved":    {"review_finished", "PLAYORA finished reviewing this order."},
	"payment_reversed": {"review_hold", "Work is on hold while PLAYORA reviews this order."},
}

func lastChange(ctx context.Context, c *ent.Client, row *ent.Order, audience string) (*LastChange, error) {
	event, err := c.OrderEvent.Query().Where(orderevent.OrderIDEQ(row.ID), orderevent.ActionIn(updateActions...)).Order(ent.Desc(orderevent.FieldVersion)).First(ctx)
	if ent.IsNotFound(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	changes, err := orderstate.History(ctx, c, row.ID, event)
	if err != nil {
		return nil, err
	}
	alias := ""
	if event.ActorID != "" {
		actor, e := c.User.Get(ctx, event.ActorID)
		if e != nil && !ent.IsNotFound(e) {
			return nil, e
		}
		if actor != nil {
			alias = actor.StaffAlias
		}
	}
	change, action, note := changes[event.ID], event.Action, event.Message
	if safe, ok := boosterSafeUpdates[event.Action]; ok && audience == "booster" {
		action, note = safe.action, safe.note
	}
	return &LastChange{action, change.From, change.To, note, orderstate.Kind(event.ActorRole), orderstate.Label(event.ActorRole, alias, audience == "admin"), event.CreatedAt}, nil
}

// detail adds the single-order read model; lists keep their cheaper view.
func (s *Store) detail(ctx context.Context, c *ent.Client, row *ent.Order, work *ent.Fulfillment, audience string) (View, error) {
	result, err := view(ctx, c, row, work, audience)
	if err != nil {
		return View{}, err
	}
	if result.LastChange, err = lastChange(ctx, c, row, audience); err != nil {
		return View{}, err
	}
	if audience == "account" {
		if result.Next, err = s.customerNext(ctx, c, row, work); err != nil {
			return View{}, err
		}
	}
	return result, nil
}

// changedLabels lists the fields a save changed, by label and never by value:
// order events have no erasure path.
func changedLabels(service catalog.ServiceDefinition, before map[string]any, after map[string]any) []string {
	labels := []string{}
	size := 0
	for _, field := range service.Fields {
		if field.Stage != "fulfillment" || sameAnswer(before[field.Key], after[field.Key]) {
			continue
		}
		if size += len(field.Label); size > maxChangedLabels {
			return append(labels, "other details")
		}
		labels = append(labels, field.Label)
	}
	return labels
}

func sameAnswer(a, b any) bool {
	first, firstErr := json.Marshal(a)
	second, secondErr := json.Marshal(b)
	return firstErr == nil && secondErr == nil && (bytes.Equal(first, second) || (blankAnswer(first) && blankAnswer(second)))
}

func blankAnswer(raw []byte) bool {
	return string(raw) == "null" || string(raw) == `""`
}
