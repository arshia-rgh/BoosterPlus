package conversations

import (
	"context"
	"encoding/base64"
	"slices"
	"strings"
	"time"

	"entgo.io/ent/dialect/sql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/user"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/communication"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// ListFilters applies discovery before pagination, never over a partial client page.
type ListFilters struct {
	After    string
	State    string
	Assigned string
	OrderID  string
	Customer string
	Search   string
	Kind     string
	Unread   string
	// Sort is updated (default) or waiting (time in the current state); Dir
	// is desc (default) or asc. Staff only (card #150).
	Sort string
	Dir  string
}

// List returns bounded audience-scoped metadata; bodies/internal previews are never searched.
func (s *Store) List(ctx context.Context, p *identity.Principal, admin bool, input ListFilters) (Listing, error) {
	result := Listing{Conversations: []View{}}
	p, err := s.auth.Recheck(ctx, p, capability(admin))
	if err != nil {
		return result, err
	}
	updated := conversation.FieldPublicUpdatedAt
	if admin {
		updated = conversation.FieldUpdatedAt
	}
	if (input.Sort != "" || input.Dir != "") && !admin {
		return result, identity.ErrForbidden
	}
	switch input.Sort {
	case "", "updated":
	case "waiting":
		updated = conversation.FieldStateChangedAt
	default:
		return result, ErrConflict
	}
	if input.Dir != "" && input.Dir != "asc" && input.Dir != "desc" {
		return result, ErrConflict
	}
	// The column is paired with the ID so equal times keep one stable order across pages.
	// Dir follows the value staff see: "desc" on waiting is the longest wait,
	// which is the oldest state change time.
	waiting := updated == conversation.FieldStateChangedAt
	ascending := (input.Dir == "asc") != waiting
	before, direction := sql.LT, ent.Desc
	if ascending {
		before, direction = sql.GT, ent.Asc
	}
	q := s.client.Conversation.Query().Limit(51)
	if waiting {
		// Threads staff owe come first, then threads the customer owes, then
		// resolved threads, which wait on no one (card #150).
		q.Order(func(selector *sql.Selector) { selector.OrderExpr(sql.Expr(resolvedRank(selector))) })
	}
	q.Order(direction(updated), direction(conversation.FieldID))
	if !admin {
		if err = identity.Require(p, "account"); err != nil {
			return result, err
		}
		q.Where(conversation.UserIDEQ(p.User.ID))
	}
	if input.Customer != "" {
		if !admin {
			return result, identity.ErrForbidden
		}
		id, e := uuid.Parse(input.Customer)
		if e != nil || id.String() != input.Customer {
			return result, ErrConflict
		}
		q.Where(conversation.UserIDEQ(input.Customer))
	}
	if input.After != "" {
		instant, id, rank, e := s.listPosition(ctx, p, admin, input.After, updated)
		if e != nil {
			return result, e
		}
		q.Where(func(selector *sql.Selector) {
			after := sql.Or(before(selector.C(updated), instant), sql.And(sql.EQ(selector.C(updated), instant), before(selector.C(conversation.FieldID), id)))
			if waiting {
				order := resolvedRank(selector)
				after = sql.Or(sql.ExprP(order+" > ?", rank), sql.And(sql.ExprP(order+" = ?", rank), after))
			}
			selector.Where(after)
		})
	}
	if input.State != "" {
		if !slices.Contains([]string{"open", "waiting", "resolved"}, input.State) {
			return result, ErrConflict
		}
		q.Where(conversation.StateEQ(conversation.State(input.State)))
	}
	if input.Assigned != "" {
		if !admin {
			return result, identity.ErrForbidden
		}
		switch input.Assigned {
		case "me":
			q.Where(conversation.AssignedToEQ(p.User.ID))
		case "unassigned":
			q.Where(conversation.AssignedToEQ(""))
		default:
			return result, ErrConflict
		}
	}
	if input.OrderID != "" {
		id, e := uuid.Parse(input.OrderID)
		if e != nil || id.String() != input.OrderID {
			return result, ErrConflict
		}
		q.Where(conversation.Or(conversation.OrderIDEQ(input.OrderID), conversation.LinkedOrderIDEQ(input.OrderID), conversation.FulfillmentOrderIDEQ(input.OrderID)))
	}
	if input.Kind != "" {
		if !slices.Contains([]string{"order", "presales", "submission", "fulfillment"}, input.Kind) {
			return result, ErrConflict
		}
		q.Where(conversation.KindEQ(conversation.Kind(input.Kind)))
	}
	search := strings.TrimSpace(input.Search)
	if !text(input.Search, 0, 160) {
		return result, invalid("search", "Use at most 160 characters for a subject or full reference.")
	}
	if search != "" {
		subject := conversation.SubjectContainsFold(search)
		if id, e := uuid.Parse(search); e == nil {
			ref := id.String()
			q.Where(conversation.Or(subject, conversation.IDEQ(ref), conversation.OrderIDEQ(ref), conversation.LinkedOrderIDEQ(ref), conversation.FulfillmentOrderIDEQ(ref), conversation.SubmissionIDEQ(ref)))
		} else {
			q.Where(subject)
		}
	}
	if input.Unread != "" && input.Unread != "true" && input.Unread != "false" {
		return result, ErrConflict
	}
	if input.Unread == "true" {
		q.Where(func(selector *sql.Selector) {
			selector.Where(communication.HasUnread(selector.C(conversation.FieldID), p.User.ID, admin))
		})
	}
	rows, err := q.All(ctx)
	if err != nil {
		return result, err
	}
	if len(rows) > 50 {
		instant := position(rows[49], updated)
		row := rows[49]
		next := instant.UTC().Format(time.RFC3339Nano) + "|" + row.ID
		if waiting {
			next += "|" + rankOf(row)
		}
		result.Next = base64.RawURLEncoding.EncodeToString([]byte(next))
		rows = rows[:50]
	}
	ids := make([]string, 0, len(rows))
	for _, row := range rows {
		ids = append(ids, row.ID)
	}
	unread, err := communication.UnreadBatch(ctx, s.client, ids, p.User.ID, admin)
	if err != nil {
		return Listing{}, err
	}
	names, err := s.staffNames(ctx, admin, rows)
	if err != nil {
		return Listing{}, err
	}
	for _, row := range rows {
		count := unread[row.ID]
		view := project(row, admin, count.Count, count.FirstSequence)
		view.AssignedName = names[row.AssignedTo]
		result.Conversations = append(result.Conversations, view)
	}
	if _, err = s.auth.Recheck(ctx, p, capability(admin)); err != nil {
		return Listing{}, err
	}
	return result, nil
}

// listPosition accepts old UUID bookmarks only after resource membership is checked.
// New cursors carry a stable timestamp/id boundary; neither form grants authority.
// listPosition reads a cursor: time, ID and, on a waiting sort only, the
// row's rank (see resolvedRank). A bare ID is the older cursor form.
func (s *Store) listPosition(ctx context.Context, p *identity.Principal, admin bool, value, column string) (time.Time, string, string, error) {
	waiting := column == conversation.FieldStateChangedAt
	if id, err := uuid.Parse(value); err == nil && id.String() == value {
		row, e := owned(ctx, s.client, p, value, admin)
		if e != nil {
			return time.Time{}, "", "", e
		}
		return position(row, column), row.ID, rankOf(row), nil
	}
	if len(value) > 160 {
		return time.Time{}, "", "", ErrConflict
	}
	raw, e := base64.RawURLEncoding.DecodeString(value)
	if e != nil {
		return time.Time{}, "", "", ErrConflict
	}
	parts := strings.Split(string(raw), "|")
	if len(parts) != map[bool]int{true: 3, false: 2}[waiting] || waiting && !slices.Contains([]string{"0", "1", "2"}, parts[2]) {
		return time.Time{}, "", "", ErrConflict
	}
	instant, e := time.Parse(time.RFC3339Nano, parts[0])
	if e != nil {
		return time.Time{}, "", "", ErrConflict
	}
	id, e := uuid.Parse(parts[1])
	if e != nil || id.String() != parts[1] {
		return time.Time{}, "", "", ErrConflict
	}
	rank := ""
	if waiting {
		rank = parts[2]
	}
	return instant, parts[1], rank, nil
}

// resolvedRank orders a waiting sort by whose turn it is: open (staff owe a
// reply) 0, waiting (the customer owes one) 1, resolved 2.
func resolvedRank(selector *sql.Selector) string {
	return "(CASE " + selector.C(conversation.FieldState) + " WHEN 'open' THEN 0 WHEN 'waiting' THEN 1 ELSE 2 END)"
}

func rankOf(row *ent.Conversation) string {
	switch row.State {
	case conversation.StateOpen:
		return "0"
	case conversation.StateWaiting:
		return "1"
	case conversation.StateResolved:
		return "2"
	}
	return "2"
}

// position is a row's value in the list's sort column.
func position(row *ent.Conversation, column string) time.Time {
	switch column {
	case conversation.FieldUpdatedAt:
		return row.UpdatedAt
	case conversation.FieldStateChangedAt:
		return row.StateChangedAt
	}
	return row.PublicUpdatedAt
}

// staffNames reads the assignees' staff names for an administrative page
// only (R-090: people by name, never an ID fragment). No email or role.
func (s *Store) staffNames(ctx context.Context, admin bool, rows []*ent.Conversation) (map[string]string, error) {
	result := map[string]string{}
	ids := []string{}
	for _, row := range rows {
		if admin && row.AssignedTo != "" {
			ids = append(ids, row.AssignedTo)
		}
	}
	if len(ids) == 0 {
		return result, nil
	}
	slices.Sort(ids)
	people, err := s.client.User.Query().Where(user.IDIn(slices.Compact(ids)...)).Select(user.FieldID, user.FieldDisplayName, user.FieldStaffAlias).All(ctx)
	if err != nil {
		return nil, err
	}
	for _, person := range people {
		name := strings.Join(strings.Fields(person.StaffAlias), " ")
		if name == "" {
			name = strings.Join(strings.Fields(person.DisplayName), " ")
		}
		result[person.ID] = name
	}
	return result, nil
}
