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
	unread, err := s.client.Order.Query().Where(order.IDIn(ids...), func(selector *sql.Selector) {
		thread := sql.Table(conversation.Table)
		linked := sql.Select(thread.C(conversation.FieldID)).From(thread).Where(sql.And(
			sql.Or(sql.ColumnsEQ(thread.C(conversation.FieldOrderID), selector.C(order.FieldID)), sql.ColumnsEQ(thread.C(conversation.FieldLinkedOrderID), selector.C(order.FieldID)), sql.ColumnsEQ(thread.C(conversation.FieldFulfillmentOrderID), selector.C(order.FieldID))),
			sql.ColumnsEQ(thread.C(conversation.FieldUserID), selector.C(order.FieldUserID)),
			communication.HasUnread(thread.C(conversation.FieldID), p.User.ID, admin),
		))
		selector.Where(sql.Exists(linked))
	}).IDs(ctx)
	if err != nil {
		return err
	}
	flags := map[string]bool{}
	for _, id := range unread {
		flags[id] = true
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
		flag := flags[row.ID]
		item.Unread = &flag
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
