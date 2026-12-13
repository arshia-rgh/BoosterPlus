package notifications

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversationform"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/orderevent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/emailtemplate"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/scheduling"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/sitecontent"
)

// currentAction selects only an owned, current immutable event. Older queued
// updates remain useful links, but never claim a superseded status is current.
func (s *Store) currentAction(ctx context.Context, n *ent.Notification) (string, bool, error) {
	switch n.Kind {
	case "order_customer":
		row, err := s.client.Order.Get(ctx, n.ResourceID)
		if ent.IsNotFound(err) {
			return "", false, nil
		}
		if err != nil {
			return "", false, err
		}
		if row.UserID != n.UserID {
			return "", false, nil
		}
		event, err := s.client.OrderEvent.Get(ctx, n.MessageID)
		// Order-linked conversation messages use the same generic notification kind.
		if ent.IsNotFound(err) {
			return "", true, nil
		}
		if err != nil {
			return "", false, err
		}
		if event.OrderID != row.ID {
			return "", false, nil
		}
		if event.Version == row.Version {
			if event.Action == "assigned" || event.Action == "reassigned" {
				missing, missingErr := s.gameIDsMissing(ctx, row)
				if missingErr != nil {
					return "", false, missingErr
				}
				if missing {
					return emailtemplate.GameIDsNeeded, true, nil
				}
			}
			return event.Action, true, nil
		}
	case "order_staff":
		// A superseded status falls back to the generic notice, as for customers.
		event, err := s.client.OrderEvent.Get(ctx, n.MessageID)
		if err != nil && !ent.IsNotFound(err) {
			return "", false, err
		}
		if event != nil {
			row, orderErr := s.client.Order.Get(ctx, n.ResourceID)
			if ent.IsNotFound(orderErr) {
				return "", false, nil
			}
			if orderErr != nil {
				return "", false, orderErr
			}
			if event.OrderID == row.ID && event.Version == row.Version {
				return event.Action, true, nil
			}
			return "", true, nil
		}
		actions, err := s.noticeActions(ctx, []*ent.Notification{n})
		if err != nil {
			return "", false, err
		}
		return actions[n.MessageID], true, nil
	case "submission_seller":
		row, err := s.client.AccountSubmission.Get(ctx, n.ResourceID)
		if ent.IsNotFound(err) {
			return "", false, nil
		}
		if err != nil {
			return "", false, err
		}
		if row.UserID != n.UserID {
			return "", false, nil
		}
		event, err := s.client.SubmissionEvent.Get(ctx, n.MessageID)
		if ent.IsNotFound(err) {
			return "", true, nil
		}
		if err != nil {
			return "", false, err
		}
		if event.SubmissionID != row.ID {
			return "", false, nil
		}
		if event.Version == row.Version {
			return event.Action, true, nil
		}
	}
	return "", true, nil
}

// sessionTime shows a session start in the customer's saved IANA zone, or in
// UTC when none is saved (owner, 13 December 2026: "Save on account"). Emails
// stay English.
func sessionTime(at time.Time, zone string) string {
	location, label := time.UTC, "UTC"
	if zone != "" {
		if saved, err := scheduling.Location(zone); err == nil {
			location, label = saved, zone
		}
	}
	return "Session time: " + at.In(location).Format("Monday 2 January 2006, 15:04") + " " + label
}

// activityMessage puts detail, when given, right after the fixed description.
func activityMessage(to, origin, href, kind, action, detail string, copyText sitecontent.Notifications) identity.Message {
	notice := emailtemplate.Event(kind, action)
	subject := copyText.ActivitySubject
	if subject == "New activity on PLAYORA" {
		subject = notice.Heading + " | PLAYORA"
	}
	body := notice.Description
	if detail != "" {
		body += "\n\n" + detail
	}
	if intro := strings.TrimSpace(copyText.ActivityIntro); intro != "" && intro != "There is an update in your PLAYORA account." {
		body += "\n\n" + intro
	}
	body += "\n\n" + origin + href + "\n\nChange activity email preferences in your account settings.\n\n" + copyText.Footer
	return identity.Message{To: to, Subject: subject, Body: body, View: emailtemplate.View{Heading: notice.Heading, Preview: notice.Description, ActionLabel: notice.ActionLabel, ActionURL: origin + href}}
}

// emailDestination resolves links at delivery time, so queued notices follow a
// portal-host migration without changing their immutable event/reference data.
func (s *Store) emailDestination(kind, href string) (string, string, error) {
	portal := identity.PortalCustomer
	switch kind {
	case "conversation_staff", orderAdminKind:
		portal = identity.PortalAdmin
	case "coordination_booster", "booking_staff", "order_staff":
		portal = identity.PortalBooster
	}
	if portal == identity.PortalCustomer {
		return s.origin, href, nil
	}
	destination, err := s.auth.PortalLink(portal, href)
	return "", destination, err
}

// gameIDsMissing keeps "add your game IDs" true at send time. It reads the same
// fulfillment-stage validation that blocks Start, and never any answer's value.
func (s *Store) gameIDsMissing(ctx context.Context, row *ent.Order) (bool, error) {
	work, err := s.client.Fulfillment.Query().Where(fulfillment.OrderIDEQ(row.ID)).Only(ctx)
	if ent.IsNotFound(err) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	raw, err := json.Marshal(row.Snapshot)
	if err != nil {
		return false, err
	}
	var release catalog.Release
	if err = json.Unmarshal(raw, &release); err != nil {
		return false, err
	}
	answers := catalog.Answers{}
	for _, source := range []map[string]any{row.Answers, work.Answers} {
		if raw, err = json.Marshal(source); err != nil {
			return false, err
		}
		if err = json.Unmarshal(raw, &answers); err != nil {
			return false, err
		}
	}
	return len(catalog.ValidateFulfillmentDetails(release, row.Service, row.PackageKey, row.VariantKey, answers).Issues) > 0, nil
}

// noticeActions resolves what each staff notice is about from its references.
func (s *Store) noticeActions(ctx context.Context, rows []*ent.Notification) (actions map[string]string, err error) {
	actions = map[string]string{}
	ids := []string{}
	for _, row := range rows {
		if row.Kind == "order_staff" || row.Kind == orderAdminKind {
			ids = append(ids, row.MessageID)
		}
	}
	if len(ids) == 0 {
		return actions, nil
	}
	events, err := s.client.OrderEvent.Query().Where(orderevent.IDIn(ids...)).Select(orderevent.FieldID, orderevent.FieldAction).All(ctx)
	if err != nil {
		return nil, err
	}
	for _, event := range events {
		actions[event.ID] = event.Action
	}
	args := make([]any, 0, len(ids))
	for _, id := range ids {
		args = append(args, id)
	}
	// Reads the action only: a pay event's detail may hold a private reason.
	query := "SELECT id,action FROM booster_pay_events WHERE id IN (" + strings.TrimSuffix(strings.Repeat("?,", len(ids)), ",") + ")" // #nosec G202 -- only placeholders are repeated.
	result, err := s.client.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, result.Close()) }()
	for result.Next() {
		var id, action string
		if err = result.Scan(&id, &action); err != nil {
			return nil, err
		}
		actions[id] = emailtemplate.PayActionPrefix + action
	}
	if err = result.Err(); err != nil {
		return nil, err
	}
	forms, err := s.client.ConversationForm.Query().Where(conversationform.IDIn(ids...)).Select(conversationform.FieldID).All(ctx)
	if err != nil {
		return nil, err
	}
	for _, form := range forms {
		actions[form.ID] = emailtemplate.AccessFormAnswered
	}
	return actions, nil
}
