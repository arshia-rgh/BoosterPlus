package supply

import (
	"context"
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
	// The columns leave out the order's snapshots, which are large.
	orders, err := client.Order.Query().Where(order.KindEQ(order.KindShop), order.StateIn(order.StateQueued, order.StateInProgress, order.StateOnHold), notTaken).
		Order(ent.Desc(order.FieldStateChangedAt), ent.Desc(order.FieldID)).Limit(200).Select(order.FieldID, order.FieldState).All(ctx)
	if err != nil || len(orders) == 0 {
		return nil, err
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
