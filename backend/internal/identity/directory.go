package identity

import (
	"context"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"entgo.io/ent/dialect/sql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/authidentity"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/authsession"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/user"
)

// UserQuery defines stable bounded staff directory filters.
type UserQuery struct {
	Portal string
	Search string
	Role   string
	State  string
	After  string
}

// UserPage contains only public-to-staff identity projections.
type UserPage struct {
	Users []UserView `json:"users"`
	Next  string     `json:"next"`
}

// Directory rechecks live staff authority and selects no authentication secrets.
func (s *Service) Directory(ctx context.Context, p *Principal, input UserQuery) (out UserPage, err error) {
	out.Users = []UserView{}
	if !utf8.ValidString(input.Search) || len(input.Search) > 254 || strings.ContainsRune(input.Search, 0) {
		return out, ErrInvalid
	}
	if input.After != "" {
		id, e := uuid.Parse(input.After)
		if e != nil || id.String() != input.After {
			return out, ErrInvalid
		}
	}
	err = s.AuthorizedTransaction(ctx, p, "users.read", false, func(tx *ent.Tx, current *Principal) error {
		if input.Portal != "" && !Portal(input.Portal).valid() {
			return ErrInvalid
		}
		q := tx.User.Query().Order(ent.Asc(user.FieldID)).Limit(51)
		if input.Portal != "" {
			q.Where(user.PortalEQ(input.Portal))
		}
		if input.Search != "" {
			q.Where(user.Or(user.IDEQ(input.Search), user.EmailContains(input.Search), user.DisplayNameContains(input.Search)))
		}
		if input.Role != "" {
			if !slices.Contains([]string{RoleCustomer, RoleBooster, RoleAdmin, RoleOwner}, input.Role) {
				return ErrInvalid
			}
			q.Where(user.RoleEQ(input.Role))
		}
		switch input.State {
		case "":
		case "active":
			q.Where(user.SuspendedEQ(false))
		case "suspended":
			q.Where(user.SuspendedEQ(true), user.DeletedAtIsNil())
		case "deleted":
			q.Where(user.DeletedAtNotNil())
		default:
			return ErrInvalid
		}
		if input.After != "" {
			q.Where(user.IDGT(input.After))
		}
		rows, e := q.Select(user.FieldPortal, user.FieldID, user.FieldEmailVerifiedAt, user.FieldDeletedAt, user.FieldEmail, user.FieldDisplayName, user.FieldRole, user.FieldStaffAlias, user.FieldSuspended, user.FieldMfaEnabled, user.FieldNotifyUpdates, user.FieldNotifyAvailability, user.FieldTimeZone).All(ctx)
		if e != nil {
			return e
		}
		if len(rows) > 50 {
			out.Next = rows[49].ID
			rows = rows[:50]
		}
		for _, row := range rows {
			out.Users = append(out.Users, userView(row))
		}
		if input.Portal == string(PortalCustomer) {
			if e = orderActivity(ctx, tx, out.Users); e != nil {
				return e
			}
		}
		return audit(ctx, tx, s.now(), current.User.ID, "", "users.directory", "", map[string]string{"filter_digest": s.RequestDigest("directory", []byte(input.Search+"|"+input.State+"|"+input.Role+"|"+input.Portal+"|"+input.After))})
	})
	return out, err
}

// RevokeUserSessions is a separate audited action; role hierarchy matches suspension.
func (s *Service) RevokeUserSessions(ctx context.Context, p *Principal, id string) error {
	return s.AuthorizedTransaction(ctx, p, "admin", true, func(tx *ent.Tx, current *Principal) error {
		target, e := tx.User.Get(ctx, id)
		if e != nil {
			return e
		}
		if current.User.Role != RoleOwner && (target.Role == RoleOwner || target.Role == RoleAdmin) {
			return ErrForbidden
		}
		if _, e = tx.AuthSession.Update().Where(authsession.UserIDEQ(id), authsession.RevokedAtIsNil()).SetRevokedAt(s.now()).Save(ctx); e != nil {
			return e
		}
		return audit(ctx, tx, s.now(), current.User.ID, "", "sessions.revoked_by_staff", id, map[string]string{})
	})
}

// UserSessions exposes only bounded timing metadata, never bearer material or provider subjects.
func (s *Service) UserSessions(ctx context.Context, p *Principal, id string) (out []map[string]any, err error) {
	out = []map[string]any{}
	err = s.AuthorizedTransaction(ctx, p, "users.read", false, func(tx *ent.Tx, current *Principal) error {
		target, e := tx.User.Get(ctx, id)
		if e != nil {
			return e
		}
		rows, e := tx.AuthSession.Query().Where(authsession.UserIDEQ(id), authsession.RevokedAtIsNil(), authsession.ExpiresAtGT(s.now()), authsession.LastSeenAtGT(s.now().Add(-sessionIdleTTL(Portal(target.Portal))))).Order(ent.Desc(authsession.FieldCreatedAt)).Limit(100).Select(authsession.FieldID, authsession.FieldPortal, authsession.FieldCreatedAt, authsession.FieldLastSeenAt, authsession.FieldExpiresAt).All(ctx)
		if e != nil {
			return e
		}
		for _, row := range rows {
			out = append(out, map[string]any{"id": row.ID, "portal": row.Portal, "created_at": row.CreatedAt, "last_seen_at": row.LastSeenAt, "expires_at": row.ExpiresAt, "current": row.ID == current.Session.ID})
		}
		return audit(ctx, tx, s.now(), current.User.ID, "", "users.sessions_read", id, map[string]string{})
	})
	return out, err
}

// orderActivity adds each customer's paid order count and latest paid order
// time to one directory page: one grouped read over the page's IDs. Paid means
// the order's active contract is settled; cancelled, rejected and expired
// orders are left out (owner, 12 December 2026, card #150).
func orderActivity(ctx context.Context, tx *ent.Tx, users []UserView) error {
	ids := make([]string, 0, len(users))
	for _, item := range users {
		ids = append(ids, item.ID)
	}
	var totals []struct {
		UserID string    `json:"user_id"`
		Count  int       `json:"count"`
		Max    time.Time `json:"max"`
	}
	paid := func(selector *sql.Selector) {
		contract := sql.Table(ordercontract.Table)
		selector.Where(sql.In(selector.C(order.FieldCurrentContract), sql.Select(contract.C(ordercontract.FieldID)).From(contract).Where(sql.And(
			sql.ColumnsEQ(contract.C(ordercontract.FieldActiveOrderID), selector.C(order.FieldID)),
			sql.ColumnsEQ(contract.C(ordercontract.FieldOrderID), selector.C(order.FieldID)),
			sql.ColumnsEQ(contract.C(ordercontract.FieldUserID), selector.C(order.FieldUserID)),
			sql.EQ(contract.C(ordercontract.FieldPaymentState), string(ordercontract.PaymentStateSettled)),
		))))
	}
	if err := tx.Order.Query().Where(order.UserIDIn(ids...), order.StateNotIn(order.StateCancelled, order.StateRejected, order.StateExpired), paid).GroupBy(order.FieldUserID).Aggregate(ent.Count(), ent.Max(order.FieldCreatedAt)).Scan(ctx, &totals); err != nil {
		return err
	}
	for i := range users {
		count := 0
		users[i].OrderCount = &count
		for _, total := range totals {
			if total.UserID == users[i].ID {
				count, last := total.Count, total.Max
				users[i].OrderCount, users[i].LastOrderAt = &count, &last
			}
		}
	}
	return nil
}

// CustomerProfile is the staff read of one customer account (card #527). It
// adds the account's age and sign-in methods; it never carries provider
// subjects, factor secrets or session tokens.
type CustomerProfile struct {
	UserView
	CreatedAt     time.Time `json:"created_at"`
	SignInMethods []string  `json:"sign_in_methods"`
}

// CustomerProfile reads a customer account for staff and audits the read,
// like the session and wallet reads the profile page also makes.
func (s *Service) CustomerProfile(ctx context.Context, p *Principal, id string) (out CustomerProfile, err error) {
	err = s.AuthorizedTransaction(ctx, p, "users.read", false, func(tx *ent.Tx, current *Principal) error {
		target, e := tx.User.Query().Where(user.IDEQ(id), user.PortalEQ(string(PortalCustomer))).Only(ctx)
		if e != nil {
			return e
		}
		out = CustomerProfile{UserView: userView(target), CreatedAt: target.CreatedAt, SignInMethods: []string{}}
		if target.DeletedAt == nil {
			// Every customer can sign in with an e-mail code; Google only once linked.
			out.SignInMethods = append(out.SignInMethods, "email")
			google, e := tx.AuthIdentity.Query().Where(authidentity.UserIDEQ(id), authidentity.ProviderEQ("google")).Exist(ctx)
			if e != nil {
				return e
			}
			if google {
				out.SignInMethods = append(out.SignInMethods, "google")
			}
		}
		return audit(ctx, tx, s.now(), current.User.ID, "", "users.profile_read", id, map[string]string{})
	})
	return out, err
}
