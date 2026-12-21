// Package notifications owns private activity notices and reference-only delivery jobs.
package notifications

import (
	"context"
	"encoding/json"
	"errors"
	"net/url"
	"slices"
	"strings"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/notification"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/predicate"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/user"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/emailtemplate"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/sitecontent"
)

// Store sends authorized activity notices; private message bodies never enter email jobs.
type Store struct {
	client *ent.Client
	auth   *identity.Service
	origin string
}

// New validates the operator-configured origin used for links, never customer URLs.
func New(client *ent.Client, auth *identity.Service, origin string) (*Store, error) {
	u, err := url.Parse(origin)
	if err != nil || u.Host == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.Path != "" && u.Path != "/" || (u.Scheme != "http" && u.Scheme != "https") {
		return nil, errors.New("notification origin invalid")
	}
	return &Store{client, auth, strings.TrimRight(origin, "/")}, nil
}

// Enqueue persists a deduplicated notice and delivery reference in the caller's business transaction.
func Enqueue(ctx context.Context, tx *ent.Tx, userID, resourceID, eventID, kind string, now time.Time) error {
	if _, ok := path(kind, resourceID); !ok {
		return errors.New("notification kind invalid")
	}
	existing, err := tx.Notification.Query().Where(notification.UserIDEQ(userID), notification.MessageIDEQ(eventID)).Only(ctx)
	if err == nil {
		if existing.ResourceID != resourceID || existing.Kind != kind {
			return errors.New("notification idempotency conflict")
		}
		return nil
	}
	if !ent.IsNotFound(err) {
		return err
	}
	id, idErr := uuid.NewV7()
	if idErr != nil {
		return idErr
	}
	create := tx.Notification.Create().SetID(id.String()).SetUserID(userID).SetResourceID(resourceID).SetMessageID(eventID).SetKind(kind).SetCreatedAt(now)
	if kind == orderAdminKind {
		return create.SetEmailState(notification.EmailStateSuppressed).Exec(ctx)
	}
	n, err := create.Save(ctx)
	if err != nil {
		return err
	}
	payload, err := json.Marshal(map[string]string{"notification_id": n.ID})
	if err != nil {
		return err
	}
	_, err = jobs.EnqueueEntTx(ctx, tx, "activity.email", "activity:"+n.ID, payload)
	return err
}

// orderAdminKind is in-app only: every administrator receives it, so emailing
// each one about routine order activity would be noise.
const orderAdminKind = "order_admin"

// EnqueueAdmins notifies every active administrator about one order event. Only
// references are stored, so no pay or other private detail enters the notice.
func EnqueueAdmins(ctx context.Context, tx *ent.Tx, orderID, eventID string, now time.Time) error {
	admins, err := tx.User.Query().Where(user.PortalEQ(string(identity.PortalAdmin)), user.RoleIn(identity.RoleAdmin, identity.RoleOwner), user.SuspendedEQ(false), user.MfaEnabledEQ(true)).Order(ent.Asc(user.FieldID)).Limit(100).Select(user.FieldID).All(ctx)
	if err != nil {
		return err
	}
	for _, admin := range admins {
		if err = Enqueue(ctx, tx, admin.ID, orderID, eventID, orderAdminKind, now); err != nil {
			return err
		}
	}
	return nil
}
func path(kind, id string) (string, bool) {
	switch kind {
	case orderAdminKind:
		return "/admin/orders/" + url.PathEscape(id), true
	case "review_customer":
		return "/orders/" + url.PathEscape(id) + "#purchase-review", true
	case "submission_seller":
		return "/sell/" + url.PathEscape(id), true
	case "coordination_booster":
		return "/booster/support/" + url.PathEscape(id), true
	case "conversation_customer":
		return "/support/" + url.PathEscape(id), true
	case "conversation_staff":
		return "/admin/support/" + url.PathEscape(id), true
	case "booking_staff", "order_staff":
		return "/booster/orders/" + url.PathEscape(id), true
	case "order_customer", "booking_customer":
		return "/orders/" + url.PathEscape(id), true
	default:
		return "", false
	}
}

// View exposes no email, private text, or provider delivery details.
type View struct {
	ID        string    `json:"id"`
	Kind      string    `json:"kind"`
	Label     string    `json:"label"`
	Href      string    `json:"href"`
	Read      bool      `json:"read"`
	CreatedAt time.Time `json:"created_at"`
	// Subject names a support conversation the reader can open (card #568):
	// the customer's own thread or, for staff, any thread. Never a booster's.
	Subject string `json:"subject,omitempty"`
}

// Listing is bounded and uses a UUID cursor within the authenticated account.
type Listing struct {
	Notifications []View `json:"notifications"`
	Next          string `json:"next"`
	// Unread counts the portal's unread notices on every page, older pages
	// included, so Mark all read and the bell agree (card #659).
	Unread int `json:"unread"`
}

// portalKinds keeps staff notices out of customer pagination and read mutations.
func portalKinds(portal identity.Portal) []string {
	switch portal {
	case identity.PortalCustomer:
		return []string{"review_customer", "submission_seller", "conversation_customer", "order_customer", "booking_customer"}
	case identity.PortalBooster:
		return []string{"coordination_booster", "booking_staff", "order_staff"}
	case identity.PortalAdmin:
		return []string{"conversation_staff", orderAdminKind}
	default:
		return nil
	}
}

// List reads only the selected portal's owned notices.
func (s *Store) List(ctx context.Context, p *identity.Principal, after string) (Listing, error) {
	result := Listing{Notifications: []View{}}
	if err := identity.Require(p, "self"); err != nil {
		return result, err
	}
	if len(after) > 36 {
		return result, identity.ErrInvalid
	}
	owned := []predicate.Notification{notification.UserIDEQ(p.User.ID), notification.KindIn(portalKinds(identity.Portal(p.Session.Portal))...)}
	q := s.client.Notification.Query().Where(owned...).Order(ent.Desc(notification.FieldID)).Limit(51)
	if after != "" {
		q.Where(notification.IDLT(after))
	}
	rows, err := q.All(ctx)
	if err != nil {
		return result, err
	}
	if result.Unread, err = s.client.Notification.Query().Where(append(owned, notification.ReadAtIsNil())...).Count(ctx); err != nil {
		return result, err
	}
	if len(rows) > 50 {
		result.Next = rows[49].ID
		rows = rows[:50]
	}
	actions, err := s.noticeActions(ctx, rows)
	if err != nil {
		return result, err
	}
	subjects, err := s.noticeSubjects(ctx, p, rows)
	if err != nil {
		return result, err
	}
	for _, row := range rows {
		href, ok := path(row.Kind, row.ResourceID)
		if !ok {
			return result, errors.New("notification kind invalid")
		}
		result.Notifications = append(result.Notifications, View{row.ID, row.Kind, emailtemplate.Label(row.Kind, actions[row.MessageID]), href, row.ReadAt != nil, row.CreatedAt, subjects[row.ID]})
	}
	return result, nil
}

// noticeSubjects reads the subjects of conversation notices in one query. A
// customer gets only threads they still own; a booster gets none.
func (s *Store) noticeSubjects(ctx context.Context, p *identity.Principal, rows []*ent.Notification) (map[string]string, error) {
	subjects := map[string]string{}
	ids := []string{}
	for _, row := range rows {
		if row.Kind == "conversation_customer" || row.Kind == "conversation_staff" {
			ids = append(ids, row.ResourceID)
		}
	}
	if len(ids) == 0 {
		return subjects, nil
	}
	threads, err := s.client.Conversation.Query().Where(conversation.IDIn(ids...)).Select(conversation.FieldID, conversation.FieldUserID, conversation.FieldSubject).All(ctx)
	if err != nil {
		return nil, err
	}
	byID := map[string]*ent.Conversation{}
	for _, thread := range threads {
		byID[thread.ID] = thread
	}
	for _, row := range rows {
		thread := byID[row.ResourceID]
		if thread == nil {
			continue
		}
		if row.Kind == "conversation_staff" || thread.UserID == p.User.ID {
			subjects[row.ID] = thread.Subject
		}
	}
	return subjects, nil
}

// Read marks an owned notice read and is idempotent for missing/unowned IDs.
func (s *Store) Read(ctx context.Context, p *identity.Principal, id string) error {
	return s.auth.AuthorizedTransaction(ctx, p, "self", false, func(tx *ent.Tx, current *identity.Principal) error {
		_, err := tx.Notification.Update().Where(notification.IDEQ(id), notification.UserIDEQ(current.User.ID), notification.KindIn(portalKinds(identity.Portal(current.Session.Portal))...), notification.ReadAtIsNil()).SetReadAt(time.Now()).Save(ctx)
		return err
	})
}

// ReadAll marks the signed-in portal's unread notices up to upTo, the newest
// notice the person has listed, read (card #557). A notice that arrived later
// stays unread and keeps its email; notices of the account's other portals and
// of other accounts are never touched. Notice IDs are UUIDv7, so ID order is
// creation order, as List relies on.
func (s *Store) ReadAll(ctx context.Context, p *identity.Principal, upTo string) error {
	if upTo == "" || len(upTo) > 36 {
		return identity.ErrInvalid
	}
	return s.auth.AuthorizedTransaction(ctx, p, "self", false, func(tx *ent.Tx, current *identity.Principal) error {
		_, err := tx.Notification.Update().Where(notification.UserIDEQ(current.User.ID), notification.KindIn(portalKinds(identity.Portal(current.Session.Portal))...), notification.ReadAtIsNil(), notification.IDLTE(upTo)).SetReadAt(time.Now()).Save(ctx)
		return err
	})
}

// EmailHandler honors current preferences and authority. SMTP is at least once;
// retries after an ambiguous remote acceptance can duplicate email, never notices.
func (s *Store) EmailHandler(sender identity.Sender) jobs.Handler {
	return func(ctx context.Context, job jobs.Job) error {
		var ref struct {
			ID string `json:"notification_id"`
		}
		if err := json.Unmarshal(job.Payload, &ref); err != nil || ref.ID == "" {
			return errors.New("activity reference invalid")
		}
		row, err := s.client.Notification.Get(ctx, ref.ID)
		if ent.IsNotFound(err) {
			return nil
		}
		if err != nil {
			return err
		}
		if row.EmailState != notification.EmailStatePending {
			return nil
		}
		account, err := s.client.User.Get(ctx, row.UserID)
		if err != nil && !ent.IsNotFound(err) {
			return err
		}
		state := notification.EmailStateSuppressed
		if account != nil && !account.Suspended && account.NotifyUpdates && row.ReadAt == nil && row.CreatedAt.After(time.Now().Add(-7*24*time.Hour)) {
			allowed := row.Kind != "conversation_staff" || account.Role == identity.RoleAdmin || account.Role == identity.RoleOwner
			if row.Kind == "review_customer" {
				purchase, readErr := s.client.Order.Get(ctx, row.ResourceID)
				if readErr != nil && !ent.IsNotFound(readErr) {
					return readErr
				}
				allowed = purchase != nil && purchase.UserID == account.ID
			}
			if row.Kind == "submission_seller" {
				submission, readErr := s.client.AccountSubmission.Get(ctx, row.ResourceID)
				if readErr != nil && !ent.IsNotFound(readErr) {
					return readErr
				}
				allowed = submission != nil && submission.UserID == account.ID
			}
			if row.Kind == "booking_customer" || row.Kind == "booking_staff" {
				allowed, err = s.bookingAllowed(ctx, row, account)
				if err != nil {
					return err
				}
			}
			if row.Kind == "coordination_booster" {
				allowed, err = s.coordinationAllowed(ctx, row, account)
				if err != nil {
					return err
				}
			}
			if row.Kind == "order_staff" {
				allowed, err = s.staffOrderAllowed(ctx, row, account)
				if err != nil {
					return err
				}
			}
			href, ok := path(row.Kind, row.ResourceID)
			if !ok {
				return errors.New("activity kind invalid")
			}
			if allowed && slices.Contains(portalKinds(identity.Portal(account.Portal)), row.Kind) {
				action, currentAllowed, actionErr := s.currentAction(ctx, row)
				if actionErr != nil {
					return actionErr
				}
				if !currentAllowed {
					_, suppressErr := s.client.Notification.UpdateOneID(row.ID).SetEmailState(state).SetEmailedAt(time.Now()).Save(ctx)
					return suppressErr
				}
				messageCopy, copyErr := sitecontent.NotificationCopy(ctx, s.client)
				if copyErr != nil {
					return copyErr
				}
				origin, destination, linkErr := s.emailDestination(row.Kind, href)
				if linkErr != nil {
					return linkErr
				}
				detail := ""
				if row.Kind == "booking_customer" {
					session, readErr := s.client.Booking.Get(ctx, row.MessageID)
					if readErr != nil {
						return readErr
					}
					detail = sessionTime(session.StartsAt, account.TimeZone)
				}
				if err = sender.Send(ctx, activityMessage(account.Email, origin, destination, row.Kind, action, detail, messageCopy)); err != nil {
					return errors.New("activity email delivery unavailable")
				}
				state = notification.EmailStateSent
			}
		}
		_, err = s.client.Notification.Update().Where(notification.IDEQ(row.ID), notification.EmailStateEQ(notification.EmailStatePending)).SetEmailState(state).SetEmailedAt(time.Now()).Save(ctx)
		return err
	}
}
