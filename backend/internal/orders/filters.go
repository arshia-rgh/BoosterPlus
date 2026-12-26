package orders

import (
	"slices"
	"time"

	"entgo.io/ent/dialect/sql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
)

// Filters is the structured staff queue filter; all dates use inclusive/exclusive UTC bounds.
type Filters struct {
	Delivery string
	Game     string
	Kind     string
	Customer string
	Assigned string
	From     string
	To       string
	// Sort is created (default), updated or waiting (time in the current
	// state); Dir is desc (default) or asc. Staff queues only (card #150).
	Sort string
	Dir  string
}

// applyFilters gets the orders of supply.NeedStaff for the "attention" filter.
func applyFilters(q *ent.OrderQuery, admin bool, f Filters, needStaff []string) error {
	if !admin && f != (Filters{}) {
		return ErrConflict
	}
	if f.Game != "" {
		if !text(f.Game, 1, 80) {
			return ErrConflict
		}
		q.Where(order.SlugEQ(f.Game))
	}
	if f.Kind != "" {
		if e := order.KindValidator(order.Kind(f.Kind)); e != nil {
			return ErrConflict
		}
		q.Where(order.KindEQ(order.Kind(f.Kind)))
	}
	if f.Customer != "" {
		id, e := uuid.Parse(f.Customer)
		if e != nil || id.String() != f.Customer {
			return ErrConflict
		}
		q.Where(order.UserIDEQ(f.Customer))
	}
	if f.Assigned != "" {
		if f.Assigned != "unassigned" {
			id, e := uuid.Parse(f.Assigned)
			if e != nil || id.String() != f.Assigned {
				return ErrConflict
			}
		}
		q.Where(func(s *sql.Selector) {
			boost, shop := sql.Table("fulfillments"), sql.Table("shop_deliveries")
			a, b := sql.Select(boost.C("order_id")).From(boost), sql.Select(shop.C("order_id")).From(shop)
			if f.Assigned == "unassigned" {
				a.Where(sql.NEQ(boost.C("assigned_id"), ""))
				b.Where(sql.NEQ(shop.C("assigned_id"), ""))
				supplier := sql.Table("supplier_purchases")
				s.Where(sql.And(sql.NotIn(s.C(order.FieldID), a), sql.NotIn(s.C(order.FieldID), b), sql.NotIn(s.C(order.FieldID), sql.Select(supplier.C("order_id")).From(supplier))))
			} else {
				a.Where(sql.EQ(boost.C("assigned_id"), f.Assigned))
				b.Where(sql.EQ(shop.C("assigned_id"), f.Assigned))
				s.Where(sql.Or(sql.In(s.C(order.FieldID), a), sql.In(s.C(order.FieldID), b)))
			}
		})
	}
	if f.Delivery != "" {
		switch f.Delivery {
		case "processing", "held", "submitted", "completed", "cancelled", "supplier", "attention":
		default:
			return ErrConflict
		}
		if f.Delivery == "attention" {
			// Supplier obligations needing a staff decision: every non-success
			// outcome, held routing and taken-over deliveries not yet resolved.
			// With every order the overview counts, so its tile opens them all.
			q.Where(order.KindEQ(order.KindShop), func(s *sql.Selector) {
				provider, plan, done := sql.Table("supplier_purchases"), sql.Table("supplier_routing_plans"), sql.Table("shop_deliveries")
				problems := sql.Select(provider.C("order_id")).From(provider).Where(sql.Or(sql.In(provider.C("state"), "held", "partial", "cancelled", "failed", "retryable", "unresolved"), sql.NEQ(provider.C("issue"), "")))
				held := sql.Select(plan.C("order_id")).From(plan).Where(sql.And(sql.EQ(plan.C("state"), "held"), sql.IsNull(plan.C("selected_purchase_id"))))
				taken := sql.Select(done.C("order_id")).From(done).Where(sql.EQ(done.C("state"), "processing"))
				resolved := sql.Select(done.C("order_id")).From(done).Where(sql.In(done.C("state"), "completed", "failed"))
				late := sql.Select(provider.C("order_id")).From(provider).Where(sql.EQ(provider.C("issue"), "after_staff_resolution"))
				open := sql.And(sql.Or(sql.In(s.C(order.FieldID), problems), sql.In(s.C(order.FieldID), held), sql.In(s.C(order.FieldID), taken)), sql.NotIn(s.C(order.FieldID), resolved))
				listed := sql.Or(open, sql.In(s.C(order.FieldID), late))
				if len(needStaff) > 0 {
					ids := make([]any, len(needStaff))
					for i, id := range needStaff {
						ids[i] = id
					}
					listed = sql.Or(listed, sql.In(s.C(order.FieldID), ids...))
				}
				s.Where(listed)
			})
		} else {
			q.Where(order.KindEQ(order.KindShop), func(s *sql.Selector) {
				t := sql.Table("shop_deliveries")
				manual := sql.In(s.C(order.FieldID), sql.Select(t.C("order_id")).From(t).Where(sql.EQ(t.C("state"), f.Delivery)))
				provider := sql.Table("supplier_purchases")
				q := sql.Select(provider.C("order_id")).From(provider)
				switch f.Delivery {
				case "processing":
					q.Where(sql.In(provider.C("state"), "checking", "sending", "pending", "unresolved"))
				case "held":
					q.Where(sql.In(provider.C("state"), "held", "partial", "cancelled"))
				case "supplier":
				default:
					q.Where(sql.EQ(provider.C("state"), f.Delivery))
				}
				s.Where(sql.Or(manual, sql.In(s.C(order.FieldID), q)))
			})
		}
	}
	var from, to time.Time
	if f.From != "" {
		var e error
		from, e = time.Parse("2006-01-02", f.From)
		if e != nil || from.Year() < 1000 {
			return ErrConflict
		}
		q.Where(order.CreatedAtGTE(from))
	}
	if f.To != "" {
		var e error
		to, e = time.Parse("2006-01-02", f.To)
		if e != nil || to.Year() < 1000 {
			return ErrConflict
		}
		q.Where(order.CreatedAtLT(to))
	}
	if !from.IsZero() && !to.IsZero() && !from.Before(to) {
		return ErrConflict
	}
	return nil
}

// listOrder maps a staff sort to its column. Every column is paired with
// the ID so equal times keep one stable order across pages.
func listOrder(f Filters) (string, bool, error) {
	key := map[string]string{"": order.FieldCreatedAt, "created": order.FieldCreatedAt, "updated": order.FieldUpdatedAt, "waiting": order.FieldStateChangedAt}[f.Sort]
	if key == "" || f.Dir != "" && f.Dir != "asc" && f.Dir != "desc" {
		return "", false, ErrConflict
	}
	// Dir follows the value staff see: a waiting time, which grows as the
	// state change time gets older, so "desc" (longest wait) is the oldest time.
	return key, (f.Dir == "asc") != (key == order.FieldStateChangedAt), nil
}

// closedRank is 1 for orders that are no longer waiting on anyone. A waiting
// sort lists them after every open order, in either direction (card #150).
func closedRank(selector *sql.Selector) string {
	return "(CASE WHEN " + selector.C(order.FieldState) + " IN ('completed','rejected','cancelled','expired') THEN 1 ELSE 0 END)"
}

func rankOf(state order.State) string {
	if slices.Contains([]order.State{order.StateCompleted, order.StateRejected, order.StateCancelled, order.StateExpired}, state) {
		return "1"
	}
	return "0"
}

func sortValue(row *ent.Order, key string) time.Time {
	switch key {
	case order.FieldUpdatedAt:
		return row.UpdatedAt
	case order.FieldStateChangedAt:
		return row.StateChangedAt
	}
	return row.CreatedAt
}
