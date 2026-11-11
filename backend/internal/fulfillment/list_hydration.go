package fulfillment

import (
	"context"
	stdsql "database/sql"
	"errors"
	"strconv"
	"strings"
	"time"

	"entgo.io/ent/dialect/sql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/booking"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/user"
)

// listViews hydrates only an already-filtered page in its authorization
// transaction. Related reads are bounded by page size, never shared or cached
// across callers, and never run concurrently on the transaction connection.
func (s *Store) listViews(ctx context.Context, c *ent.Client, works []*ent.Fulfillment, audience string) ([]View, error) {
	result := make([]View, 0, len(works))
	if len(works) == 0 {
		return result, nil
	}
	if len(works) > 50 {
		return nil, ErrInvalid
	}
	ids, people := make([]string, 0, len(works)), make([]string, 0, len(works))
	for _, work := range works {
		ids = append(ids, work.OrderID)
		people = append(people, work.AssignedID)
	}
	orders, err := listPaidOrders(ctx, c, ids)
	if err != nil {
		return nil, err
	}
	targets, err := c.User.Query().Where(user.IDIn(people...)).Select(user.FieldID, user.FieldStaffAlias, user.FieldSuspended, user.FieldMfaEnabled, user.FieldRole).All(ctx)
	if err != nil {
		return nil, err
	}
	byPerson := make(map[string]*ent.User, len(targets))
	for _, target := range targets {
		byPerson[target.ID] = target
	}
	threads, err := c.Conversation.Query().Where(conversation.FulfillmentOrderIDIn(ids...)).Select(conversation.FieldID, conversation.FieldFulfillmentOrderID, conversation.FieldBoosterShared).All(ctx)
	if err != nil {
		return nil, err
	}
	byOrder := make(map[string]*ent.Conversation, len(threads))
	for _, thread := range threads {
		if thread.FulfillmentOrderID == nil || byOrder[*thread.FulfillmentOrderID] != nil {
			return nil, ErrConflict
		}
		byOrder[*thread.FulfillmentOrderID] = thread
	}
	workloads, err := listWorkloads(ctx, c, works)
	if err != nil {
		return nil, err
	}
	pay, err := listPay(ctx, c, ids)
	if err != nil {
		return nil, err
	}
	next, err := listNextSessions(ctx, c, works, orders, s.now())
	if err != nil {
		return nil, err
	}
	for _, work := range works {
		row, target := orders[work.OrderID], byPerson[work.AssignedID]
		if row == nil || target == nil {
			return nil, ErrConflict
		}
		count := workloads[work.AssignedID]
		// Every page order has a valid paid contract, but only active work is
		// included in the grouped workload. Completed work must not subtract one.
		if len(work.Forecast) > 0 && active(row) {
			count--
		}
		item, e := projectView(row, work, target, byOrder[row.ID], count, audience)
		if e != nil {
			return nil, e
		}
		if e = pay[row.ID].apply(work, &item); e != nil {
			return nil, e
		}
		item.NextSession = next[row.ID]
		result = append(result, item)
	}
	return result, nil
}

func listPaidOrders(ctx context.Context, c *ent.Client, ids []string) (map[string]*ent.Order, error) {
	rows, err := c.Order.Query().Where(order.IDIn(ids...)).All(ctx)
	if err != nil {
		return nil, err
	}
	contractIDs := make([]string, 0, len(rows))
	for _, row := range rows {
		contractIDs = append(contractIDs, row.CurrentContract)
	}
	contracts, err := c.OrderContract.Query().Where(ordercontract.IDIn(contractIDs...), ordercontract.PaymentStateEQ(ordercontract.PaymentStateSettled)).Select(ordercontract.FieldID, ordercontract.FieldOrderID, ordercontract.FieldActiveOrderID, ordercontract.FieldUserID).All(ctx)
	if err != nil {
		return nil, err
	}
	byContract := make(map[string]*ent.OrderContract, len(contracts))
	for _, contract := range contracts {
		byContract[contract.ID] = contract
	}
	result := make(map[string]*ent.Order, len(rows))
	for _, row := range rows {
		contract := byContract[row.CurrentContract]
		if contract == nil || contract.OrderID != row.ID || contract.ActiveOrderID == nil || *contract.ActiveOrderID != row.ID || contract.UserID != row.UserID || (row.Kind != order.KindCustom && row.Kind != order.KindPackage) {
			return nil, ErrConflict
		}
		result[row.ID] = row
	}
	if len(result) != len(ids) {
		return nil, ErrConflict
	}
	return result, nil
}

func listWorkloads(ctx context.Context, c *ent.Client, works []*ent.Fulfillment) (map[string]int, error) {
	people := make([]string, 0, len(works))
	for _, work := range works {
		if len(work.Forecast) > 0 {
			people = append(people, work.AssignedID)
		}
	}
	result := make(map[string]int, len(people))
	if len(people) == 0 {
		return result, nil
	}
	var counts []struct {
		AssignedID string `json:"assigned_id"`
		Count      int    `json:"count"`
	}
	err := c.Fulfillment.Query().Where(fulfillment.AssignedIDIn(people...), func(s *sql.Selector) {
		o, contract := sql.Table(order.Table), sql.Table(ordercontract.Table)
		s.Join(o).On(s.C(fulfillment.FieldOrderID), o.C(order.FieldID)).
			Join(contract).On(o.C(order.FieldCurrentContract), contract.C(ordercontract.FieldID)).
			Where(sql.And(sql.In(o.C(order.FieldState), "queued", "in_progress", "on_hold"),
				sql.EQ(contract.C(ordercontract.FieldPaymentState), "settled"),
				sql.ColumnsEQ(contract.C(ordercontract.FieldOrderID), o.C(order.FieldID)),
				sql.ColumnsEQ(contract.C(ordercontract.FieldActiveOrderID), o.C(order.FieldID)),
				sql.ColumnsEQ(contract.C(ordercontract.FieldUserID), o.C(order.FieldUserID))))
	}).GroupBy(fulfillment.FieldAssignedID).Aggregate(ent.Count()).Scan(ctx, &counts)
	if err != nil {
		return nil, err
	}
	for _, count := range counts {
		result[count.AssignedID] = count.Count
	}
	return result, nil
}

type listPayView struct {
	id, booster, state, amount string
	legacy, released           bool
}

func (p listPayView) apply(work *ent.Fulfillment, item *View) error {
	if p.id == "" {
		item.LegacyPay = p.legacy
		return nil
	}
	if p.booster != work.AssignedID {
		return ErrConflict
	}
	item.EarningsID, item.PayAgreementState, item.PayNetMinor = p.id, p.state, p.amount
	item.PayReleased = p.released
	return nil
}

func listPay(ctx context.Context, c *ent.Client, ids []string) (result map[string]listPayView, err error) {
	result = make(map[string]listPayView, len(ids))
	// Explicit aliases must exist before SELECT columns are constructed:
	// Ent assigns default aliases when Join runs, after those strings exist.
	a := sql.Table("booster_pay_assignments").As("assignment")
	g := sql.Table("booster_pay_agreements").As("agreement")
	r := sql.Table("booster_pay_releases").As("released")
	query, args := sql.Select(a.C("current_order_id"), a.C("id"), a.C("booster_id"), g.C("id"), g.C("state"), g.C("net_minor"), r.C("assignment_id")).From(a).
		LeftJoin(g).On(a.C("current_agreement_id"), g.C("id")).
		LeftJoin(r).On(a.C("id"), r.C("assignment_id")).Where(sql.In(a.C("current_order_id"), stringsAny(ids)...)).Query()
	rows, err := c.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	for rows.Next() {
		var orderID string
		var value listPayView
		var agreement, state, released stdsql.NullString
		var amount stdsql.NullInt64
		if err = rows.Scan(&orderID, &value.id, &value.booster, &agreement, &state, &amount, &released); err != nil {
			return nil, err
		}
		if !agreement.Valid || !state.Valid || !amount.Valid || result[orderID].id != "" {
			return nil, ErrConflict
		}
		value.state, value.amount, value.released = state.String, strconv.FormatInt(amount.Int64, 10), released.Valid
		result[orderID] = value
	}
	if err = errors.Join(rows.Err(), rows.Close()); err != nil {
		return nil, err
	}
	missing := make([]string, 0, len(ids))
	for _, id := range ids {
		if result[id].id == "" {
			missing = append(missing, id)
		}
	}
	if len(missing) == 0 {
		return result, nil
	}
	legacyQuery, legacyArgs := sql.Select("order_id").From(sql.Table("booster_legacy_assignments")).Where(sql.In("order_id", stringsAny(missing)...)).Query()
	legacyRows, err := c.QueryContext(ctx, legacyQuery, legacyArgs...)
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, legacyRows.Close()) }()
	for legacyRows.Next() {
		var id string
		if err = legacyRows.Scan(&id); err != nil {
			return nil, err
		}
		result[id] = listPayView{legacy: true}
	}
	return result, legacyRows.Err()
}

func stringsAny(values []string) []any {
	result := make([]any, len(values))
	for i, value := range values {
		result[i] = value
	}
	return result
}

func listNextSessions(ctx context.Context, c *ent.Client, works []*ent.Fulfillment, orders map[string]*ent.Order, now time.Time) (result map[string]*AgendaItem, err error) {
	result = make(map[string]*AgendaItem)
	queries, args := make([]string, 0, len(works)), make([]any, 0, 4*len(works))
	for _, work := range works {
		row := orders[work.OrderID]
		if row == nil || !active(row) || work.Mode != fulfillment.ModeTogether {
			continue
		}
		// One indexed top-one branch per eligible page row, in one database
		// round trip. Never materialize the order's full booking history.
		q, a := sql.Select(booking.FieldID, booking.FieldOrderID, booking.FieldStartsAt, booking.FieldEndsAt, booking.FieldTimezone, booking.FieldState).
			From(sql.Table(booking.Table)).Where(sql.And(sql.EQ(booking.FieldOrderID, row.ID), sql.EQ(booking.FieldAssignedID, work.AssignedID), sql.EQ(booking.FieldState, "confirmed"), sql.GT(booking.FieldEndsAt, now))).
			OrderBy(booking.FieldStartsAt, booking.FieldID).Limit(1).Query()
		queries, args = append(queries, "("+q+")"), append(args, a...)
	}
	if len(queries) == 0 {
		return result, nil
	}
	rows, err := c.QueryContext(ctx, strings.Join(queries, " UNION ALL "), args...)
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	for rows.Next() {
		item := new(AgendaItem)
		if err = rows.Scan(&item.ID, &item.OrderID, &item.StartsAt, &item.EndsAt, &item.Timezone, &item.State); err != nil {
			return nil, err
		}
		if orders[item.OrderID] == nil || result[item.OrderID] != nil {
			return nil, ErrConflict
		}
		item.Game = orders[item.OrderID].GameName
		result[item.OrderID] = item
	}
	return result, rows.Err()
}
