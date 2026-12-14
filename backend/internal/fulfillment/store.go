package fulfillment

import (
	"context"
	"errors"
	"slices"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/user"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/communication"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/notifications"
)

func record(ctx context.Context, c *ent.Client, id string) (*ent.Fulfillment, error) {
	return c.Fulfillment.Query().Where(fulfillment.OrderIDEQ(id)).Only(ctx)
}
func authority(p *identity.Principal, row *ent.Order, work *ent.Fulfillment, audience string) error {
	switch audience {
	case "account":
		if p.User.ID == row.UserID {
			return nil
		}
	case "admin":
		return identity.Require(p, "admin")
	case "booster":
		if err := identity.Require(p, "booster"); err != nil {
			return err
		}
		if work != nil && work.AssignedID == p.User.ID {
			return nil
		}
	}
	return identity.ErrForbidden
}
func view(ctx context.Context, c *ent.Client, row *ent.Order, work *ent.Fulfillment, audience string) (View, error) {
	target, err := c.User.Get(ctx, work.AssignedID)
	if err != nil {
		return View{}, err
	}
	workload := 0
	if len(work.Forecast) > 0 {
		workload, err = forecastWorkload(ctx, c, work)
		if err != nil {
			return View{}, err
		}
	}
	thread, err := c.Conversation.Query().Where(conversation.FulfillmentOrderIDEQ(row.ID)).Only(ctx)
	if err != nil && !ent.IsNotFound(err) {
		return View{}, err
	}
	result, err := projectView(row, work, target, thread, workload, audience)
	if err != nil {
		return View{}, err
	}
	if err = addPayView(ctx, c, row, work, &result, audience); err != nil {
		return View{}, err
	}
	return result, nil
}

// projectView is shared by single-record and page reads; all supplied records
// were read inside the caller's existing authorization transaction.
func projectView(row *ent.Order, work *ent.Fulfillment, target *ent.User, thread *ent.Conversation, workload int, audience string) (View, error) {
	release, service, answers, err := definition(row)
	if err != nil {
		return View{}, err
	}
	later, err := decode[catalog.Answers](work.Answers)
	if err != nil {
		return View{}, err
	}
	for key, value := range later {
		answers[key] = value
	}
	alias := target.StaffAlias
	if alias == "" {
		alias = "Boosting team"
	}
	result := View{OrderID: row.ID, OrderVersion: row.Version, Version: work.Version, AccessVersion: work.AccessVersion, Game: row.GameName, GameSlug: row.Slug, Service: service.Name, State: string(row.State), Mode: string(work.Mode), SecretHours: service.Fulfillment.SecretHours, Alias: alias, Progress: work.Progress, CompletionPending: work.CompletionPending, Note: work.CurrentNote, EstimatedStart: work.EstimatedStart, EstimatedFinish: work.EstimatedFinish, UpdatedAt: work.UpdatedAt}
	if len(work.Forecast) > 0 {
		saved, e := decode[savedForecast](work.Forecast)
		if e != nil {
			return View{}, e
		}
		result.Forecast = &saved.Forecast
		result.ForecastReview = work.Version != saved.Version || workload != saved.Workload || target.Suspended || !target.MfaEnabled || !slices.Contains([]string{"booster", "administrator", "owner"}, target.Role)
	}
	if thread != nil && (audience != "booster" || thread.BoosterShared && active(row)) {
		result.CoordinationID, result.CoordinationShared = thread.ID, thread.BoosterShared
	}
	if audience != "booster" {
		result.Handoff = later
	}
	if audience == "admin" {
		result.AssignedID = work.AssignedID
	}
	result.Shared = catalog.SharedFields(release.Configuration, service, answers)
	result.ServiceName, result.RankRoute = workName(row, service), catalog.RankRouteFor(release.Configuration, service, answers)
	return result, nil
}

// Get rechecks live session and assignment inside the same read transaction.
func (s *Store) Get(ctx context.Context, p *identity.Principal, id, audience string) (View, error) {
	var result View
	err := s.auth.AuthorizedTransaction(ctx, p, audience, false, func(tx *ent.Tx, current *identity.Principal) error {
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
		result, e = s.detail(ctx, tx.Client(), row, work, audience)
		return e
	})
	return result, err
}
func audit(ctx context.Context, tx *ent.Tx, p *identity.Principal, row *ent.Order, action, note string, now time.Time) error {
	_, err := tx.AuthAudit.Create().SetID(uuid.NewString()).SetActorID(p.User.ID).SetTargetID(row.ID).SetAction("fulfillment_" + action).SetMetadata(map[string]string{}).SetCreatedAt(now).Save(ctx)
	if err != nil {
		return err
	}
	event, err := tx.OrderEvent.Create().SetOrderID(row.ID).SetVersion(row.Version).SetAction(action).SetMessage(note).SetActorID(p.User.ID).SetActorRole(p.User.Role).SetCreatedAt(now).Save(ctx)
	if err != nil {
		return err
	}
	if p.User.ID != row.UserID {
		if err = notifications.Enqueue(ctx, tx, row.UserID, row.ID, event.ID, "order_customer", now); err != nil {
			return err
		}
	}
	staffActor := p.User.Role == identity.RoleAdmin || p.User.Role == identity.RoleOwner
	if action == "assigned" || action == "reassigned" || p.User.ID == row.UserID || staffActor && slices.Contains(boosterNoticeActions, action) {
		work, readErr := record(ctx, tx.Client(), row.ID)
		if readErr != nil {
			return readErr
		}
		if work.AssignedID != p.User.ID && work.AssignedID != row.UserID {
			if err = notifications.Enqueue(ctx, tx, work.AssignedID, row.ID, event.ID, "order_staff", now); err != nil {
				return err
			}
		}
	}
	if p.User.Role == identity.RoleBooster && slices.Contains(adminNoticeActions, action) || p.User.ID == row.UserID && action == "session_proposed" {
		return notifications.EnqueueAdmins(ctx, tx, row.ID, event.ID, now)
	}
	return nil
}

// Who else hears about an update. Other cross-notices are deliberately later.
var (
	boosterNoticeActions = []string{"hold", "return_completion", "approve_completion", "session_confirm"}
	adminNoticeActions   = []string{"hold", "submit_completion"}
)

// Assign initializes only paid orders with an explicit mode and active MFA staff.
func (s *Store) Assign(ctx context.Context, p *identity.Principal, id string, input Assignment) (View, error) {
	var issues []catalog.Issue
	if parsed, err := uuid.Parse(input.AssignedID); err != nil || parsed.String() != input.AssignedID {
		issues = append(issues, catalog.Issue{Path: "assigned_id", Message: "Choose a booster."})
	}
	if !bounded(input.Reason, 1, 2000) {
		issues = append(issues, catalog.Issue{Path: "reason", Message: "Write a reason, up to 2,000 characters."})
	}
	if len(issues) > 0 {
		return View{}, &catalog.Invalid{Issues: issues}
	}
	if input.Version < 0 || input.Version >= 2147483646 {
		return View{}, ErrInvalid
	}
	var result View
	err := s.auth.StaffTransaction(ctx, p, true, func(tx *ent.Tx, current *identity.Principal) error {
		row, e := paid(ctx, tx.Client(), id)
		if e != nil {
			return e
		}
		if !active(row) || row.Version != input.OrderVersion || row.Version >= 2147483646 {
			return ErrConflict
		}
		target, e := tx.User.Query().Where(user.IDEQ(input.AssignedID), user.PortalEQ(string(identity.PortalBooster)), user.RoleEQ(identity.RoleBooster), user.SuspendedEQ(false), user.MfaEnabledEQ(true)).Only(ctx)
		if ent.IsNotFound(e) {
			return ErrBoosterIneligible
		}
		if e != nil {
			return e
		}
		_, service, answers, e := definition(row)
		if e != nil {
			return e
		}
		mode, e := catalog.FulfillmentMode(service, answers)
		if e != nil {
			return e
		}
		work, e := record(ctx, tx.Client(), id)
		if e != nil && !ent.IsNotFound(e) {
			return e
		}
		now := s.now().UTC()
		previousBooster, action := "", "assigned"
		if work != nil {
			previousBooster = work.AssignedID
		}
		if work == nil {
			if input.Version != 0 {
				return ErrConflict
			}
			work, e = tx.Fulfillment.Create().SetOrderID(id).SetAssignedID(target.ID).SetMode(fulfillment.Mode(mode)).SetCurrentNote(input.Reason).SetAnswers(map[string]any{}).SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
		} else {
			if work.Version != input.Version {
				return ErrConflict
			}
			accessVersion := work.AccessVersion
			if work.AssignedID != target.ID {
				accessVersion++
				action = "reassigned"
				if e = s.cancelBookingsInTx(ctx, tx, current, row.ID, "Staff assignment changed; propose a new session."); e != nil {
					return e
				}
				if e = s.revokeInTx(ctx, tx, current, row, "reassigned"); e != nil {
					return e
				}
				hold := tx.Order.UpdateOneID(row.ID).SetState(order.StateOnHold)
				if row.State != order.StateOnHold {
					hold.SetStateChangedAt(now)
				}
				row, e = hold.Save(ctx)
				if e != nil {
					return e
				}
			}
			work, e = tx.Fulfillment.UpdateOneID(work.ID).AddVersion(1).SetAssignedID(target.ID).SetAccessVersion(accessVersion).SetCompletionPending(false).SetCurrentNote(input.Reason).SetUpdatedAt(now).Save(ctx)
		}
		if e != nil {
			return e
		}
		if e = bindAssignmentPay(ctx, tx, current, row, work, previousBooster, input, now); e != nil {
			return e
		}
		if e = s.ensureSharedChat(ctx, tx, current, row, now); e != nil {
			return e
		}
		row, e = tx.Order.UpdateOneID(row.ID).AddVersion(1).SetUpdatedAt(now).Save(ctx)
		if e != nil {
			return e
		}
		if e = audit(ctx, tx, current, row, action, input.Reason, now); e != nil {
			return e
		}
		result, e = s.detail(ctx, tx.Client(), row, work, "admin")
		return e
	})
	return result, err
}

// ensureSharedChat gives assigned work its chat at once, without extra notices:
// the assignment itself already notifies both people. An existing thread is left
// as it is, so a chat staff paused stays paused.
func (s *Store) ensureSharedChat(ctx context.Context, tx *ent.Tx, p *identity.Principal, row *ent.Order, now time.Time) error {
	_, created, err := communication.EnsureSharedThread(ctx, tx, row, p.User.ID, s.auth.RequestDigest("coordination", []byte(row.ID)), now)
	if errors.Is(err, communication.ErrSharedThreadRace) {
		return ErrConflict
	}
	if err != nil || !created {
		return err
	}
	return calendarAudit(ctx, tx, p, row.ID, "fulfillment_sharing_created", now)
}

// Staff lists only currently active MFA-enabled assignable identities.
type Staff struct {
	ID    string `json:"id"`
	Alias string `json:"alias"`
	Role  string `json:"role"`
}

// Directory exposes staff assignment identifiers to administrators only.
func (s *Store) Directory(ctx context.Context, p *identity.Principal) ([]Staff, error) {
	result := []Staff{}
	err := s.auth.AuthorizedTransaction(ctx, p, "admin", false, func(tx *ent.Tx, _ *identity.Principal) error {
		rows, e := tx.User.Query().Where(user.PortalEQ(string(identity.PortalBooster)), user.RoleEQ(identity.RoleBooster), user.SuspendedEQ(false), user.MfaEnabledEQ(true)).Order(ent.Asc(user.FieldID)).Limit(100).All(ctx)
		if e != nil {
			return e
		}
		result = []Staff{}
		for _, row := range rows {
			alias := row.StaffAlias
			if alias == "" {
				alias = "Boosting team"
			}
			result = append(result, Staff{row.ID, alias, row.Role})
		}
		return nil
	})
	return result, err
}
