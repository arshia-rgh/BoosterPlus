package supply

import (
	"context"
	"errors"
	"maps"
	"slices"
	"strings"
	"time"

	entsql "entgo.io/ent/dialect/sql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopdelivery"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierattempt"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
)

// DeliveryProblem is a paid shop order whose supplier delivery needs a person.
type DeliveryProblem struct {
	OrderID string
	// Classification is the one the staff order page shows (attentionCases).
	Classification string
	// Unclear means the supplier may still deliver: nobody may deliver by hand.
	Unclear bool
}

// unclearAfter leaves the automatic status checks time to learn the outcome.
const unclearAfter = 5 * time.Minute

// notTaken leaves out the orders that staff deliver, or already closed.
func notTaken(orders *entsql.Selector) {
	delivery := entsql.Table(shopdelivery.Table)
	orders.Where(entsql.NotExists(entsql.Select(delivery.C(shopdelivery.FieldID)).From(delivery).Where(entsql.ColumnsEQ(delivery.C(shopdelivery.FieldOrderID), orders.C(order.FieldID)))))
}

// DeliveryProblems lists the undelivered orders that the staff order page marks
// as needing attention, latest first. It only reads. An order that staff already
// deliver, or that a payment or case holds, is not listed.
func DeliveryProblems(ctx context.Context, client *ent.Client, now time.Time) ([]DeliveryProblem, error) {
	orders, err := undelivered(client).Order(ent.Desc(order.FieldStateChangedAt), ent.Desc(order.FieldID)).Limit(200).Select(order.FieldID, order.FieldState).All(ctx)
	if err != nil {
		return nil, err
	}
	return problems(ctx, client, orders, now)
}

// undelivered selects the orders that can have a delivery problem. Read only
// their ID and state: the snapshots are large.
func undelivered(client *ent.Client) *ent.OrderQuery {
	return client.Order.Query().Where(order.KindEQ(order.KindShop), order.StateIn(order.StateQueued, order.StateInProgress, order.StateOnHold), notTaken)
}

// Late selects paid shop orders past their longest promised time, as o.id. Its
// arguments are LateArgs.
const Late = ` FROM orders o
 JOIN order_contracts c ON c.id=o.current_contract
 JOIN payment_allocations a ON a.contract_id=c.id
 WHERE o.kind='shop' AND o.state IN ('queued','in_progress')
 AND a.created_at<=TIMESTAMPADD(MINUTE,-IF(CAST(JSON_UNQUOTE(JSON_EXTRACT(c.data,'$.delivery_max_hours')) AS SIGNED)=0,?,60*CAST(JSON_UNQUOTE(JSON_EXTRACT(c.data,'$.delivery_max_hours')) AS SIGNED)),?)
 AND NOT EXISTS(SELECT 1 FROM shop_deliveries d WHERE d.order_id=o.id AND d.state IN ('submitted','completed','failed'))`

// instantDelivery is how long an instant delivery may take.
const instantDelivery = 30 * time.Minute

// LateArgs are the arguments of Late.
func LateArgs(now time.Time) []any { return []any{int(instantDelivery / time.Minute), now} }

// NeedStaff returns every order whose delivery needs a person: what
// DeliveryProblems and Late find, each order once. The overview, the owner's
// bot and the staff list use it, so they agree with the alerts. With orders, it
// looks at these only.
//
// shortcut: about 0.2 s for 1,000 open orders, while the overview holds the
// security lock. Count before that transaction when thousands are open.
func NeedStaff(ctx context.Context, client *ent.Client, now time.Time, orders ...string) (_ []string, err error) {
	query, args := "SELECT o.id"+Late, LateArgs(now)
	if len(orders) > 0 {
		query += " AND o.id IN (?" + strings.Repeat(",?", len(orders)-1) + ")"
		for _, id := range orders {
			args = append(args, id)
		}
	}
	rows, err := client.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	found := map[string]bool{}
	for rows.Next() {
		var id string
		if err = rows.Scan(&id); err != nil {
			return nil, err
		}
		found[id] = true
	}
	if err = rows.Err(); err != nil {
		return nil, err
	}
	const batch = 1000
	for after := ""; ; {
		query := undelivered(client).Where(order.IDGT(after))
		if len(orders) > 0 {
			query.Where(order.IDIn(orders...))
		}
		page, err := query.Order(ent.Asc(order.FieldID)).Limit(batch).Select(order.FieldID, order.FieldState).All(ctx)
		if err != nil {
			return nil, err
		}
		list, err := problems(ctx, client, page, now)
		if err != nil {
			return nil, err
		}
		for _, problem := range list {
			found[problem.OrderID] = true
		}
		if len(page) < batch {
			return slices.Sorted(maps.Keys(found)), nil
		}
		after = page[batch-1].ID
	}
}

func problems(ctx context.Context, client *ent.Client, orders []*ent.Order, now time.Time) ([]DeliveryProblem, error) {
	if len(orders) == 0 {
		return nil, nil
	}
	ids := make([]string, 0, len(orders))
	for _, row := range orders {
		ids = append(ids, row.ID)
	}
	purchases, err := client.SupplierPurchase.Query().Where(supplierpurchase.OrderIDIn(ids...)).All(ctx)
	if err != nil {
		return nil, err
	}
	plans, err := client.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDIn(ids...)).
		Select(supplierroutingplan.FieldID, supplierroutingplan.FieldOrderID, supplierroutingplan.FieldState, supplierroutingplan.FieldIssue).All(ctx)
	if err != nil {
		return nil, err
	}
	attempts := make([]string, 0, len(purchases))
	rows := make(map[string]*resolutionRows, len(orders))
	for _, row := range orders {
		rows[row.ID] = &resolutionRows{order: row}
	}
	for _, row := range purchases {
		rows[row.OrderID].purchase = row
		attempts = append(attempts, attemptID(row))
	}
	for _, row := range plans {
		rows[row.OrderID].plan = row
	}
	entries, err := client.SupplierAttempt.Query().Where(supplierattempt.IDIn(attempts...)).All(ctx)
	if err != nil {
		return nil, err
	}
	entry := make(map[string]*ent.SupplierAttempt, len(entries))
	for _, row := range entries {
		entry[row.ID] = row
	}
	var out []DeliveryProblem
	for _, id := range ids {
		row := rows[id]
		var last *ent.SupplierAttempt
		if row.purchase != nil {
			last = entry[attemptID(row.purchase)]
		}
		view := attentionView(*row, last)
		if !view.Needed || view.Classification == "payment_or_case_review" {
			continue
		}
		// The supplier may well have delivered here, so "failed" would be wrong.
		// The order stays open, and is reported once it is late.
		if view.Classification == "supplier_cost_review" {
			continue
		}
		// The supplier accepted the order, so this is only a status check that
		// failed. The next one repeats it.
		if !view.OutcomeKnown && view.ProviderOrderID != "" && !terminal(view.ProviderStatus) && !fazerTerminal(view.ProviderStatus) {
			continue
		}
		if !view.OutcomeKnown && view.CreateClaimedAt != nil && now.Sub(*view.CreateClaimedAt) < unclearAfter {
			continue
		}
		out = append(out, DeliveryProblem{OrderID: id, Classification: view.Classification, Unclear: !view.OutcomeKnown})
	}
	return out, nil
}
