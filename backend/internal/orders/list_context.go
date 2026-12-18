package orders

import (
	"context"
	"slices"
	"strconv"
	"strings"

	"entgo.io/ent/dialect/sql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/conversation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/predicate"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopdelivery"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpurchase"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingplan"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/user"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/communication"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

// listContext batches accepted prices and unread existence for at most 50 owned
// summaries. Message contents and staff-only cursors never enter the response.
func (s *Store) listContext(ctx context.Context, p *identity.Principal, admin bool, rows []*ent.Order, result *Listing) error {
	if len(rows) == 0 {
		return nil
	}
	ids, contracts := make([]string, 0, len(rows)), make([]string, 0, len(rows))
	for _, row := range rows {
		ids = append(ids, row.ID)
		if row.CurrentContract != "" {
			contracts = append(contracts, row.CurrentContract)
		}
	}
	assignments := map[string]string{}
	deliveryStates := map[string]string{}
	supplierOrders, attention := map[string]bool{}, map[string]bool{}
	deliveries, err := s.client.ShopDelivery.Query().Where(shopdelivery.OrderIDIn(ids...)).Limit(50).All(ctx)
	if err != nil {
		return err
	}
	for _, delivery := range deliveries {
		assignments[delivery.OrderID] = delivery.AssignedID
		deliveryStates[delivery.OrderID] = delivery.State
	}
	decided := func(id string) bool {
		state := deliveryStates[id]
		return state == "completed" || state == "failed"
	}

	if admin {
		work, workErr := s.client.Fulfillment.Query().Where(fulfillment.OrderIDIn(ids...)).Select(fulfillment.FieldOrderID, fulfillment.FieldAssignedID).Limit(50).All(ctx)
		if workErr != nil {
			return workErr
		}
		for _, item := range work {
			assignments[item.OrderID] = item.AssignedID
		}

		supplierRows, supplierErr := s.client.SupplierPurchase.Query().Where(supplierpurchase.OrderIDIn(ids...)).Select(supplierpurchase.FieldOrderID, supplierpurchase.FieldState, supplierpurchase.FieldIssue).Limit(50).All(ctx)
		if supplierErr != nil {
			return supplierErr
		}
		held, heldErr := s.client.SupplierRoutingPlan.Query().Where(supplierroutingplan.OrderIDIn(ids...), supplierroutingplan.StateEQ("held"), supplierroutingplan.SelectedPurchaseIDIsNil()).Select(supplierroutingplan.FieldOrderID).Limit(50).All(ctx)
		if heldErr != nil {
			return heldErr
		}
		for _, plan := range held {
			attention[plan.OrderID] = !decided(plan.OrderID)
		}
		for _, delivery := range supplierRows {
			problem := slices.Contains([]string{"held", "partial", "cancelled", "failed", "retryable", "unresolved"}, delivery.State) || delivery.Issue != ""
			attention[delivery.OrderID] = problem && !decided(delivery.OrderID) || delivery.Issue == "after_staff_resolution"
			supplierOrders[delivery.OrderID] = true
			// An explicit staff decision outranks the internal supplier state.
			if _, decided := deliveryStates[delivery.OrderID]; !decided {
				deliveryStates[delivery.OrderID] = delivery.State
				delete(assignments, delivery.OrderID)
			}
		}
	}
	prices := map[string]*ent.OrderContract{}
	if len(contracts) > 0 {
		records, contractErr := s.client.OrderContract.Query().Where(ordercontract.IDIn(contracts...), ordercontract.OrderIDIn(ids...)).Limit(50).All(ctx)
		if contractErr != nil {
			return contractErr
		}
		for _, record := range records {
			prices[record.ID] = record
		}
	}
	// Card #649: a customer's row counts only the threads the record's Messages
	// tab opens, so the row and the record agree; a linked pre-sales thread's
	// unread messages show in the customer's Messages inbox instead. Staff rows
	// still count linked threads.
	counts, _, err := s.unreadCounts(ctx, p.User.ID, admin, admin, rows)
	if err != nil {
		return err
	}
	shopIDs := []string{}
	for _, row := range rows {
		if row.Kind == order.KindShop {
			shopIDs = append(shopIDs, row.ID)
		}
	}
	refunds, err := shopRefundOutcomes(ctx, s.client, shopIDs)
	if err != nil {
		return err
	}
	if err = s.boostSnapshots(ctx, rows); err != nil {
		return err
	}
	names, err := s.staffNames(ctx, admin, rows, assignments)
	if err != nil {
		return err
	}
	for _, row := range rows {
		item := summary(row)
		if row.Kind == order.KindShop {
			var work *ent.ShopDelivery
			for _, delivery := range deliveries {
				if delivery.OrderID == row.ID {
					work = delivery
					break
				}
			}
			shopOutcome(row, work, &item)
			item.ShopRefund = refunds[row.ID]
		}
		if admin {
			assigned := assignments[row.ID]
			item.Staff = &StaffSummary{SupplierDelivery: supplierOrders[row.ID], SupplierAttention: attention[row.ID], DeliveryState: deliveryStates[row.ID], CustomerID: row.UserID, AssignedID: assigned, PaymentState: "no_agreement", CustomerName: names[row.UserID].customer, AssignedName: names[assigned].staff, StateChangedAt: row.StateChangedAt}
		}
		flag, count := counts[row.ID] > 0, counts[row.ID]
		item.Unread, item.UnreadCount = &flag, &count
		if row.CurrentContract != "" {
			contract := prices[row.CurrentContract]
			if contract == nil || contract.OrderID != row.ID || contract.UserID != row.UserID {
				return ErrConflict
			}
			price, decodeErr := decode[Commercial](contract.Data)
			if decodeErr != nil {
				return decodeErr
			}
			if item.Staff != nil {
				item.Staff.PaymentState = string(contract.PaymentState)
			}
			item.AcceptedPrice = acceptedListPrice(price)
		}
		result.Orders = append(result.Orders, item)
	}
	return nil
}

// unreadCounts sums the reader's unread incoming messages per order across the
// order's own threads (its support and fulfillment threads, and with linked a
// pre-sales thread linked to it). Only staff rows pass linked: the record's
// Messages tab never opens a linked pre-sales thread, so the customer's record
// and row leave it out (card #649) and it is read in the Messages inbox. Only
// threads that have unread messages are read, and only their counts leave this
// function: never bodies or sender IDs.
// unreadCounts also returns, per order, the part of the count that is in the
// order's shared chat (its fulfillment thread), so the record can say which
// channel holds the unread messages (card #649).
func (s *Store) unreadCounts(ctx context.Context, readerID string, admin, linked bool, rows []*ent.Order) (map[string]int, map[string]int, error) {
	owners := make(map[string]string, len(rows))
	ids := make([]string, 0, len(rows))
	users := make([]string, 0, len(rows))
	for _, row := range rows {
		owners[row.ID] = row.UserID
		ids = append(ids, row.ID)
		if !slices.Contains(users, row.UserID) {
			users = append(users, row.UserID)
		}
	}
	// linked_order_id has no index, so it joins the OR only for the list; the
	// user filter (the same owner rule applied below) keeps the read on the
	// customer index instead of the whole table.
	byOrder := []predicate.Conversation{conversation.OrderIDIn(ids...), conversation.FulfillmentOrderIDIn(ids...)}
	if linked {
		byOrder = append(byOrder, conversation.LinkedOrderIDIn(ids...))
	}
	threads, err := s.client.Conversation.Query().Where(
		conversation.UserIDIn(users...),
		conversation.Or(byOrder...),
		func(selector *sql.Selector) {
			selector.Where(communication.HasUnread(selector.C(conversation.FieldID), readerID, admin))
		},
	).Select(conversation.FieldID, conversation.FieldUserID, conversation.FieldOrderID, conversation.FieldLinkedOrderID, conversation.FieldFulfillmentOrderID).All(ctx)
	if err != nil {
		return nil, nil, err
	}
	threadIDs := make([]string, 0, len(threads))
	for _, thread := range threads {
		threadIDs = append(threadIDs, thread.ID)
	}
	unread, err := communication.UnreadBatch(ctx, s.client, threadIDs, readerID, admin)
	if err != nil {
		return nil, nil, err
	}
	counts, shared := make(map[string]int, len(rows)), make(map[string]int, len(rows))
	for _, thread := range threads {
		// A thread counts once for each order it names, and only for the order's own customer.
		named := []*string{thread.OrderID, thread.FulfillmentOrderID}
		if linked {
			named = append(named, thread.LinkedOrderID)
		}
		for _, orderID := range uniqueIDs(named...) {
			if owner, listed := owners[orderID]; listed && owner == thread.UserID {
				counts[orderID] += unread[thread.ID].Count
				if thread.FulfillmentOrderID != nil && *thread.FulfillmentOrderID == orderID {
					shared[orderID] += unread[thread.ID].Count
				}
			}
		}
	}
	return counts, shared, nil
}

func uniqueIDs(values ...*string) []string {
	out := make([]string, 0, len(values))
	for _, value := range values {
		if value != nil && *value != "" && !slices.Contains(out, *value) {
			out = append(out, *value)
		}
	}
	return out
}

// acceptedListPrice uses only the captured contract. A later rule/coupon change
// cannot change the original price, and sub-one-percent cent savings stay visible.
func acceptedListPrice(price Commercial) *ListPrice {
	view := &ListPrice{Currency: price.Currency, AmountMinor: price.AmountMinor}
	original, saving := "", ""
	switch {
	case price.PriceAdjustment != nil && price.Discount == nil:
		original, saving = price.PriceAdjustment.OriginalMinor, price.PriceAdjustment.AmountOffMinor
	case price.Discount != nil && price.PriceAdjustment == nil:
		original, saving = price.SubtotalMinor, price.Discount.AmountMinor
	}
	if original != price.SubtotalMinor || !moneyPattern.MatchString(original) || !moneyPattern.MatchString(price.AmountMinor) || !moneyPattern.MatchString(saving) {
		return view
	}
	before, err := strconv.ParseInt(original, 10, 64)
	if err != nil {
		return view
	}
	after, err := strconv.ParseInt(price.AmountMinor, 10, 64)
	if err != nil {
		return view
	}
	saved, err := strconv.ParseInt(saving, 10, 64)
	if err != nil {
		return view
	}
	if after >= before || before-after != saved {
		return view
	}
	percent := int(saved * 100 / before)
	view.OriginalMinor, view.DiscountPercentOff = original, &percent
	return view
}

// boostSnapshots loads the catalog snapshot only for boost and package rows of
// an already authorized page, so the list can name them (orderTitle). Shop and
// account titles come from their own smaller snapshots in the page query.
func (s *Store) boostSnapshots(ctx context.Context, rows []*ent.Order) error {
	byID := map[string]*ent.Order{}
	for _, row := range rows {
		if row.Kind == order.KindCustom || row.Kind == order.KindPackage {
			byID[row.ID] = row
		}
	}
	if len(byID) == 0 {
		return nil
	}
	ids := make([]string, 0, len(byID))
	for id := range byID {
		ids = append(ids, id)
	}
	records, err := s.client.Order.Query().Where(order.IDIn(ids...)).Select(order.FieldID, order.FieldSnapshot).Limit(50).All(ctx)
	if err != nil {
		return err
	}
	for _, record := range records {
		if row := byID[record.ID]; row != nil {
			row.Snapshot = record.Snapshot
		}
	}
	return nil
}

type personNames struct{ customer, staff string }

// staffNames reads display names for an administrative page only. Customer
// lists never query them, and no email, role or account state is returned.
func (s *Store) staffNames(ctx context.Context, admin bool, rows []*ent.Order, assignments map[string]string) (map[string]personNames, error) {
	result := map[string]personNames{}
	if !admin {
		return result, nil
	}
	ids := make([]string, 0, len(rows)*2)
	for _, row := range rows {
		ids = append(ids, row.UserID)
		if assigned := assignments[row.ID]; assigned != "" {
			ids = append(ids, assigned)
		}
	}
	slices.Sort(ids)
	ids = slices.Compact(ids)
	people, err := s.client.User.Query().Where(user.IDIn(ids...)).Select(user.FieldID, user.FieldDisplayName, user.FieldStaffAlias).Limit(100).All(ctx)
	if err != nil {
		return nil, err
	}
	for _, person := range people {
		name := strings.Join(strings.Fields(person.DisplayName), " ")
		staff := strings.Join(strings.Fields(person.StaffAlias), " ")
		if staff == "" {
			staff = name
		}
		result[person.ID] = personNames{customer: name, staff: staff}
	}
	return result, nil
}
