//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/ordercontract"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/orderevent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopreservation"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopstock"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shopevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

type routingLifecycleFixture struct {
	*routingPrepareFixture
	plan    *ent.SupplierRoutingPlan
	payment *paymentFixture
	stock   *ent.ShopStock
}

func newRoutingLifecycleFixture(t *testing.T) *routingLifecycleFixture {
	t.Helper()
	f := &routingLifecycleFixture{routingPrepareFixture: newRoutingPrepareFixture(t)}
	ctx, client := t.Context(), f.base.auth.client
	// The seed helper begins with a manual order. Shared checkout owns no stock
	// reservation; retain unrelated stock counters to prove they stay unchanged.
	if _, err := client.ShopReservation.Delete().Where(shopreservation.OrderIDEQ(f.purchase.ID)).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	var err error
	f.stock, err = client.ShopStock.Query().Where(shopstock.ProductIDEQ(f.purchase.ShopProductID)).Only(ctx)
	if err != nil {
		t.Fatal(err)
	}
	tx, err := f.begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	f.plan, err = f.prepare(ctx, tx)
	if err != nil {
		t.Fatal(errors.Join(err, tx.Rollback()))
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	provider := newPaymentProvider(t)
	store := payments.New(client, f.base.auth.service, provider, "fixture:synthetic-merchant", true, f.base.now)
	policy := payments.Policy{Remedies: &payments.Remedies{Cancellation: "Synthetic cancellation review terms.", PartialWork: "Synthetic partial work review terms.", NoShow: "Synthetic no show review terms.", MissedTarget: "Synthetic missed target review terms.", RefundBasis: "Synthetic exact received funds basis.", RefundFees: "Synthetic approved fee treatment.", DisputeHours: 168, AppealHours: 48, MaxAppeals: 1}, Label: "Synthetic shared routing checkout", Text: "Synthetic testing agreement; no live merchant or real payment.", Currencies: []string{"USD"}, Routes: []payments.Route{{Code: "usdttrc20", Label: "Synthetic USDT TRON", Network: "trx"}}, FeeMode: "merchant", RateMode: "fixed", WindowMinutes: 30}
	settings, err := store.SavePolicy(ctx, f.base.admin, payments.PolicyInput{Version: 1, Action: "publish", Data: policy})
	if err != nil {
		t.Fatal(err)
	}
	f.payment = &paymentFixture{f.base, store, provider, *settings.Published}
	return f
}

func (f *routingLifecycleFixture) jobCount(t *testing.T, kind string) int {
	t.Helper()
	var count int
	if err := f.base.auth.db.QueryRowContext(t.Context(), "SELECT COUNT(*) FROM jobs WHERE kind=?", kind).Scan(&count); err != nil {
		t.Fatal(err)
	}
	return count
}

func (f *routingLifecycleFixture) schedule(t *testing.T) error {
	t.Helper()
	tx, err := f.begin(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	err = shopevents.ScheduleSupplier(t.Context(), tx, f.purchase)
	if err != nil {
		return errors.Join(err, tx.Rollback())
	}
	return tx.Commit()
}

func (f *routingLifecycleFixture) assertNoSupplierEffects(t *testing.T) {
	t.Helper()
	if f.provider.calls.Load() != 0 || f.fazer.calls.Load() != 0 || f.reads.Load() != 0 {
		t.Fatal("lifecycle helper contacted a supplier")
	}
	stock, err := f.base.auth.client.ShopStock.Get(t.Context(), f.stock.ID)
	if err != nil || stock.Reserved != f.stock.Reserved || stock.Committed != f.stock.Committed || stock.Total != f.stock.Total || stock.Version != f.stock.Version {
		t.Fatal("shared lifecycle touched manual stock", err)
	}
}

func (f *routingLifecycleFixture) seedSelected(t *testing.T) *ent.SupplierPurchase {
	t.Helper()
	ctx := t.Context()
	candidate := f.definition.Candidates[0]
	binding := candidate.Mapping.Binding
	row, err := f.base.auth.client.SupplierPurchase.Create().SetOrderID(f.purchase.ID).SetContractID(f.contract.ID).SetUserID(f.purchase.UserID).SetConnectionID(string(binding.Connection)).SetMerchantID(binding.MerchantID).SetProduct(&binding.Product).SetOfferID(binding.OfferID).SetQuantity(string(f.snapshot.Quantity)).SetMaximumCost(string(f.snapshot.MaximumCost)).SetAmountMinor(f.snapshot.AmountMinor).SetInputSecretID(f.plan.InputSecretID).SetNextCheck(f.base.now()).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	selection := &suppliers.RouteSelection{CandidateID: candidate.LinkID, Revision: candidate.Revision, Reason: "lowest_available_cost", Chosen: f.snapshot.Observations[0], Compared: f.snapshot.Observations}
	if _, err = f.base.auth.client.SupplierRoutingPlan.UpdateOneID(f.plan.ID).SetSelectedPurchaseID(row.ID).SetSelection(selection).SetSelectedAt(f.base.now()).SetState("selected").Save(ctx); err != nil {
		t.Fatal(err)
	}
	return row
}

func TestSupplierRoutingPaidLifecycleSchedulesOnlyExactObligation(t *testing.T) {
	f := newRoutingLifecycleFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	if err := f.schedule(t); err != nil || f.jobCount(t, "supplier.route") != 0 {
		t.Fatal("unpaid plan scheduled", err)
	}
	if _, err := client.Order.UpdateOneID(f.purchase.ID).SetState(order.StateQueued).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := client.OrderContract.UpdateOneID(f.contract.ID).SetPaymentState(ordercontract.PaymentStateSettled).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if err := f.schedule(t); err == nil || f.jobCount(t, "supplier.route") != 0 {
		t.Fatal("state-only payment flag scheduled a route", err)
	}
	if _, err := client.Order.UpdateOneID(f.purchase.ID).SetState(order.StateAwaitingPayment).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err := client.OrderContract.UpdateOneID(f.contract.ID).SetPaymentState(ordercontract.PaymentStateUnissued).Save(ctx); err != nil {
		t.Fatal(err)
	}
	payPurchase(t, f.payment, f.purchase.ID)
	if err := f.schedule(t); err != nil {
		t.Fatal(err)
	}
	if f.jobCount(t, "supplier.route") != 1 || f.jobCount(t, "supplier.dispatch") != 0 {
		t.Fatal("paid plan did not enqueue one route job only")
	}
	var payload string
	if err := f.base.auth.db.QueryRowContext(ctx, "SELECT payload FROM jobs WHERE kind='supplier.route'").Scan(&payload); err != nil {
		t.Fatal(err)
	}
	// TiDB may reformat its JSON column; compare the exact decoded obligation,
	// including the absence of extra fields, rather than serialized whitespace.
	var routePayload map[string]string
	if err := json.Unmarshal([]byte(payload), &routePayload); err != nil || !reflect.DeepEqual(routePayload, map[string]string{"plan_id": f.plan.ID}) {
		t.Fatal("route payload lost exact plan ID", err)
	}
	plan, err := client.SupplierRoutingPlan.Get(ctx, f.plan.ID)
	if err != nil || plan.SelectedPurchaseID != nil || plan.Selection != nil || plan.State != "awaiting_payment" {
		t.Fatal("payment allocation selected a provider", err)
	}
	tx, err := f.begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	current, err := tx.Order.Get(ctx, f.purchase.ID)
	if err != nil {
		t.Fatal(errors.Join(err, tx.Rollback()))
	}
	held, err := shopevents.HoldDeliveryAfterCase(ctx, tx, current, f.base.now(), "resume")
	if err != nil || !held {
		t.Fatal("case closure released unselected work", errors.Join(err, tx.Rollback()))
	}
	if err = tx.Commit(); err != nil {
		t.Fatal(err)
	}
	if f.jobCount(t, "supplier.route") != 1 || f.jobCount(t, "supplier.dispatch") != 0 {
		t.Fatal("case closure scheduled a replacement")
	}
	selected := f.seedSelected(t)
	if err = f.schedule(t); err != nil {
		t.Fatal(err)
	}
	if err = f.schedule(t); err != nil || f.jobCount(t, "supplier.dispatch") != 1 || f.jobCount(t, "supplier.route") != 1 {
		t.Fatal("selected obligation did not deduplicate legacy dispatch", err)
	}
	if _, err = client.SupplierRoutingPlan.UpdateOneID(plan.ID).SetSelectedPurchaseID(uuid.NewString()).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if err = f.schedule(t); !errors.Is(err, shopevents.ErrConflict) {
		t.Fatal("foreign selected pointer dispatched", err)
	}
	if _, err = client.SupplierRoutingPlan.UpdateOneID(plan.ID).SetSelectedPurchaseID(selected.ID).Save(ctx); err != nil {
		t.Fatal(err)
	}
	f.assertNoSupplierEffects(t)
}

func TestSupplierRoutingLateFundsAfterCheckoutExpiryStayInReview(t *testing.T) {
	f := newRoutingLifecycleFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	detail, err := f.base.store.Get(ctx, f.base.buyer, f.purchase.ID, false)
	if err != nil {
		t.Fatal(err)
	}
	attempt := f.payment.start(t, detail)
	f.payment.issue(t, attempt)
	closed := f.payment.reconcile(t, f.payment.evidence(t, attempt, "958", "expired", "0"))
	if closed.State != "closed" {
		t.Fatal("synthetic unpaid checkout not closed", closed.Issue)
	}
	partial := f.payment.reconcile(t, f.payment.evidence(t, attempt, "958", "partially_paid", "1"))
	if partial.State != "exception" || partial.Issue != "underpaid" {
		t.Fatal("late partial funds not held for review", partial.State, partial.Issue)
	}
	confirmed := f.payment.reconcile(t, f.payment.evidence(t, attempt, "958", "finished", "12.34000001"))
	if confirmed.State != "exception" || confirmed.Issue != "retired_contract" {
		t.Fatal("late confirmed funds allocated to expired shared checkout", confirmed.State, confirmed.Issue)
	}
	if count, e := client.PaymentAllocation.Query().Count(ctx); e != nil || count != 0 {
		t.Fatal("late funds acquired an allocation", count, e)
	}
	if count, e := client.PaymentReceipt.Query().Count(ctx); e != nil || count != 1 {
		t.Fatal("late received funds were not retained", count, e)
	}
	if f.jobCount(t, "supplier.route") != 0 || f.jobCount(t, "supplier.dispatch") != 0 {
		t.Fatal("expired shared checkout enqueued supplier purchase")
	}
	plan, err := client.SupplierRoutingPlan.Get(ctx, f.plan.ID)
	if err != nil || plan.SelectedPurchaseID != nil || plan.Selection != nil {
		t.Fatal("late funds selected a source", err)
	}
	f.assertNoSupplierEffects(t)
}

func TestSupplierRoutingLifecycleRejectsConflictingAndWrongObligations(t *testing.T) {
	f := newRoutingLifecycleFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	if _, err := client.ExecContext(ctx, "UPDATE supplier_routing_plans SET user_id=? WHERE id=?", f.base.other.User.ID, f.plan.ID); err != nil {
		t.Fatal(err)
	}
	if err := f.schedule(t); !errors.Is(err, shopevents.ErrConflict) {
		t.Fatal("foreign plan owner accepted", err)
	}
	if _, err := client.ExecContext(ctx, "UPDATE supplier_routing_plans SET user_id=? WHERE id=?", f.purchase.UserID, f.plan.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := client.ExecContext(ctx, "UPDATE order_contracts SET data=JSON_SET(data,'$.amount_minor','9999') WHERE id=?", f.contract.ID); err != nil {
		t.Fatal(err)
	}
	if err := f.schedule(t); !errors.Is(err, shopevents.ErrConflict) {
		t.Fatal("different accepted amount scheduled", err)
	}
	if _, err := client.ExecContext(ctx, "UPDATE order_contracts SET data=JSON_SET(data,'$.amount_minor','1234') WHERE id=?", f.contract.ID); err != nil {
		t.Fatal(err)
	}
	f.seedSelected(t)
	if _, err := client.SupplierRoutingPlan.UpdateOneID(f.plan.ID).ClearSelectedPurchaseID().ClearSelection().ClearSelectedAt().SetState("awaiting_payment").Save(ctx); err != nil {
		t.Fatal(err)
	}
	if err := f.schedule(t); !errors.Is(err, shopevents.ErrConflict) {
		t.Fatal("unselected plan accepted a stray legacy purchase", err)
	}
	if f.jobCount(t, "supplier.route") != 0 || f.jobCount(t, "supplier.dispatch") != 0 {
		t.Fatal("conflicting obligation enqueued work")
	}
	f.assertNoSupplierEffects(t)
}

func TestSupplierRoutingUnpaidExpiryRetainsFenceAndIsIdempotent(t *testing.T) {
	f := newRoutingLifecycleFixture(t)
	ctx, client := t.Context(), f.base.auth.client
	// Card #444: a local-offset deadline is never due to the UTC string prefilter.
	var deadline string
	if err := f.base.auth.db.QueryRowContext(ctx, "SELECT JSON_UNQUOTE(JSON_EXTRACT(data,'$.expires_at')) FROM order_contracts WHERE id=?", f.contract.ID).Scan(&deadline); err != nil || !strings.HasSuffix(deadline, "Z") {
		t.Fatal("fixture deadline is not canonical UTC", deadline, err)
	}
	f.base.auth.clock.Add(int64(time.Hour / time.Second))
	for range 2 {
		if err := f.payment.store.Maintain(ctx); err != nil {
			t.Fatal(err)
		}
	}
	plan, err := client.SupplierRoutingPlan.Get(ctx, f.plan.ID)
	if err != nil || plan.State != "cancelled" || plan.Issue != "checkout_expired" || plan.SelectedPurchaseID != nil || plan.InputSecretID != f.plan.InputSecretID || plan.Version != 2 || !reflect.DeepEqual(plan.Data, f.plan.Data) {
		t.Fatal("expiry erased immutable plan evidence", err)
	}
	contract, err := client.OrderContract.Get(ctx, f.contract.ID)
	if err != nil || contract.PaymentState != ordercontract.PaymentStateRetired || contract.ActiveOrderID != nil {
		t.Fatal("shared expired contract payable", err)
	}
	purchase, err := client.Order.Get(ctx, f.purchase.ID)
	if err != nil || purchase.State != order.StateExpired {
		t.Fatal("unfunded shared order did not expire", err)
	}
	count, err := client.OrderEvent.Query().Where(orderevent.OrderIDEQ(purchase.ID), orderevent.ActionEQ("supplier_routing_checkout_expired")).Count(ctx)
	if err != nil || count != 1 || f.jobCount(t, "supplier.route") != 0 {
		t.Fatal("expiry duplicated events or scheduled purchase", count, err)
	}
	if _, err = client.SecretBundle.Get(ctx, plan.InputSecretID); err != nil {
		t.Fatal("expiry deleted retained encrypted evidence", err)
	}
	f.assertNoSupplierEffects(t)
}

func TestSupplierRoutingExpiryPreservesUncertainFundedAndSelected(t *testing.T) {
	for _, mode := range []string{"unexpired", "ambiguous", "funded", "selected", "leased"} {
		t.Run(mode, func(t *testing.T) {
			f := newRoutingLifecycleFixture(t)
			ctx, client := t.Context(), f.base.auth.client
			if mode == "ambiguous" || mode == "funded" {
				detail, err := f.base.store.Get(ctx, f.base.buyer, f.purchase.ID, false)
				if err != nil {
					t.Fatal(err)
				}
				attempt := f.payment.start(t, detail)
				f.payment.provider.ambiguous = mode == "ambiguous"
				f.payment.issue(t, attempt)
				if mode == "funded" {
					f.payment.reconcile(t, f.payment.evidence(t, attempt, "958", "confirming", "1"))
				}
			}
			if mode == "selected" {
				f.seedSelected(t)
			}
			if mode == "leased" {
				if _, err := client.SupplierRoutingPlan.UpdateOneID(f.plan.ID).SetLeaseOwner(uuid.NewString()).SetLeaseUntil(f.base.now().Add(2 * time.Hour)).Save(ctx); err != nil {
					t.Fatal(err)
				}
			}
			advance := time.Hour
			if mode == "unexpired" {
				advance = 5 * time.Minute
			}
			f.base.auth.clock.Add(int64(advance / time.Second))
			if err := f.payment.store.Maintain(ctx); err != nil {
				t.Fatal(err)
			}
			plan, err := client.SupplierRoutingPlan.Get(ctx, f.plan.ID)
			if err != nil || plan.State == "cancelled" || plan.Issue == "checkout_expired" {
				t.Fatal("protected shared obligation retired", err)
			}
			count, err := client.OrderEvent.Query().Where(orderevent.OrderIDEQ(f.purchase.ID), orderevent.ActionEQ("supplier_routing_checkout_expired")).Count(ctx)
			if err != nil || count != 0 {
				t.Fatal("protected obligation expiry event", count, err)
			}
			f.assertNoSupplierEffects(t)
		})
	}
}
