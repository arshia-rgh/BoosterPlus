//go:build integration

package integration

import (
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	workapi "github.com/arshia-rgh/BoosterPlus/backend/internal/fulfillment"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
)

func issuePaths(err error) []string {
	var invalid *catalog.Invalid
	if !errors.As(err, &invalid) {
		return nil
	}
	paths := []string{}
	for _, issue := range invalid.Issues {
		paths = append(paths, issue.Path)
	}
	return paths
}

// Owner decision, 7 November 2026: after a cancellation or refund, staff set the
// booster's final pay alone, from zero up to the agreed amount, with a reason.
func TestBoosterFinalPayStaffDecidesAfterRefund(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	v := completedPayWork(t, f)
	refund := func() {
		t.Helper()
		now := time.Unix(f.auth.clock.Load(), 0)
		if _, err := f.auth.client.MoneyTransfer.Create().SetKind("refund").SetRequestHash(uuid.NewString()).SetOrderID(v.OrderID).SetReceiptID("").SetCaseID("").SetUserID(f.buyer.User.ID).SetAccount("wallet").SetCurrency("USD").SetNetwork("wallet").SetAmount("1.00").SetTerms("Synthetic separately confirmed buyer refund").SetRecipient(map[string]any{}).SetState("confirmed").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	pay, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil {
		t.Fatal(err)
	}
	final := func(view workapi.EarningsView, net, reason string) workapi.PayFinal {
		return workapi.PayFinal{Version: view.Version, AgreementID: view.Agreement.ID, RefundsDigest: view.RefundsDigest, RequestKey: uuid.NewString(), NetMinor: net, Reason: reason, Release: true}
	}
	// A completed order with no refund keeps its agreed pay.
	if _, err = f.work.FinalPay(ctx, f.admin, pay.ID, final(pay, "400", "Partial work after the customer's refund")); !errors.Is(err, workapi.ErrPayFinalNotAllowed) {
		t.Fatal("final pay allowed on a completed, unrefunded order", err)
	}
	refund()
	if pay, err = f.work.Earnings(ctx, f.admin, pay.ID, true); err != nil {
		t.Fatal(err)
	}
	if paths := issuePaths(func() error {
		_, e := f.work.FinalPay(ctx, f.admin, pay.ID, final(pay, "1001", "Partial work after the customer's refund"))
		return e
	}()); len(paths) != 1 || paths[0] != "net_minor" {
		t.Fatal("amount above the agreed pay was not refused on its field", paths)
	}
	if paths := issuePaths(func() error {
		_, e := f.work.FinalPay(ctx, f.admin, pay.ID, final(pay, "abc", "short"))
		return e
	}()); len(paths) != 2 || paths[0] != "net_minor" || paths[1] != "reason" {
		t.Fatal("bad amount and short reason were not refused on their fields", paths)
	}
	if _, err = f.work.FinalPay(ctx, f.booster, pay.ID, final(pay, "400", "Partial work after the customer's refund")); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("a booster set their own final pay", err)
	}
	stale := final(pay, "400", "Partial work after the customer's refund")
	refund()
	if _, err = f.work.FinalPay(ctx, f.admin, pay.ID, stale); !errors.Is(err, workapi.ErrPayChanged) {
		t.Fatal("final pay accepted refunds staff had not seen", err)
	}
	if pay, err = f.work.Earnings(ctx, f.admin, pay.ID, true); err != nil {
		t.Fatal(err)
	}
	input := final(pay, "400", "Partial work after the customer's refund")
	set, err := f.work.FinalPay(ctx, f.admin, pay.ID, input)
	if err != nil {
		t.Fatal(err)
	}
	if set.Released == nil || set.Released.NetMinor != "400" || set.Agreement.NetMinor != "400" || set.Agreement.State != "accepted" || boosterCash(t, f, f.booster.User.ID) != 400 {
		t.Fatal("final pay was not set and released", set)
	}
	// A retry of the same decision changes nothing.
	if _, err = f.work.FinalPay(ctx, f.admin, pay.ID, input); err != nil || boosterCash(t, f, f.booster.User.ID) != 400 {
		t.Fatal("retried final pay", err)
	}
	if _, err = f.work.FinalPay(ctx, f.admin, pay.ID, final(set, "100", "Another decision after release")); err == nil {
		t.Fatal("final pay changed after release")
	}
	own, err := f.work.Earnings(ctx, f.booster, pay.ID, false)
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, event := range own.History {
		if event.Action == "final_set" {
			found = strings.Contains(event.Detail, "USD 4.00") && strings.Contains(event.Detail, "USD 10.00") && strings.Contains(event.Detail, "Partial work after the customer's refund")
		}
	}
	if !found || own.Agreement.NetMinor != "400" || !own.Final || own.FinalFromMinor != "1000" {
		t.Fatal("the booster cannot see the final amount and reason", own.History)
	}
}

// A running boost's pay changes only through an offer the booster accepts, even
// after a partial refund; final pay waits for the order to end.
func TestBoosterFinalPayRefusedWhileWorkIsRunning(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	v := f.assign(t, f.paid(t, "solo"))
	now := time.Unix(f.auth.clock.Load(), 0)
	if _, err := f.auth.client.MoneyTransfer.Create().SetKind("refund").SetRequestHash(uuid.NewString()).SetOrderID(v.OrderID).SetReceiptID("").SetCaseID("").SetUserID(f.buyer.User.ID).SetAccount("wallet").SetCurrency("USD").SetNetwork("wallet").SetAmount("1.00").SetTerms("Synthetic partial refund on a running order").SetRecipient(map[string]any{}).SetState("confirmed").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err != nil {
		t.Fatal(err)
	}
	pay, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.work.FinalPay(ctx, f.admin, pay.ID, workapi.PayFinal{Version: pay.Version, AgreementID: pay.Agreement.ID, RefundsDigest: pay.RefundsDigest, RequestKey: uuid.NewString(), NetMinor: "1000", Reason: "Pay in full while the work is still running", Release: true}); !errors.Is(err, workapi.ErrPayFinalNotAllowed) {
		t.Fatal("final pay was allowed on a running order", err)
	}
	if boosterCash(t, f, f.booster.User.ID) != 0 {
		t.Fatal("a running order paid out")
	}
}

func TestBoosterFinalPayZeroOnCancelledOrder(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	v := f.assign(t, f.paid(t, "solo"))
	if _, err := f.auth.client.Order.UpdateOneID(v.OrderID).SetState(order.StateCancelled).Save(ctx); err != nil {
		t.Fatal(err)
	}
	pay, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil {
		t.Fatal(err)
	}
	set, err := f.work.FinalPay(ctx, f.admin, pay.ID, workapi.PayFinal{Version: pay.Version, AgreementID: pay.Agreement.ID, RefundsDigest: pay.RefundsDigest, RequestKey: uuid.NewString(), NetMinor: "0", Reason: "The order was cancelled before any work started", Release: true})
	if err != nil {
		t.Fatal(err)
	}
	if set.Released == nil || set.Released.NetMinor != "0" || boosterCash(t, f, f.booster.User.ID) != 0 {
		t.Fatal("zero final pay did not close the share", set)
	}
}

func TestAssignmentRefusalsNameTheField(t *testing.T) {
	f := fulfillmentDB(t)
	detail := f.paid(t, "solo")
	_, err := f.work.Assign(t.Context(), f.admin, detail.Order.ID, workapi.Assignment{OrderVersion: detail.Order.Version, AssignedID: "", Reason: ""})
	if paths := issuePaths(err); len(paths) != 2 || paths[0] != "assigned_id" || paths[1] != "reason" {
		t.Fatal("missing booster and reason were not named", paths, err)
	}
	_, err = f.work.Assign(t.Context(), f.admin, detail.Order.ID, workapi.Assignment{OrderVersion: detail.Order.Version, AssignedID: f.booster.User.ID, Reason: "Assign reviewed work", PayNetMinor: "0", PayTerms: "short", PayRequestKey: uuid.NewString()})
	if paths := issuePaths(err); len(paths) != 2 || paths[0] != "pay_net_minor" || paths[1] != "pay_terms" {
		t.Fatal("bad pay and short terms were not named", paths, err)
	}
	_, err = f.work.Assign(t.Context(), f.admin, detail.Order.ID, workapi.Assignment{OrderVersion: detail.Order.Version, AssignedID: uuid.NewString(), Reason: "Assign reviewed work", PayNetMinor: "1000", PayTerms: "Complete the agreed synthetic work for the shown amount.", PayRequestKey: uuid.NewString()})
	if !errors.Is(err, workapi.ErrBoosterIneligible) {
		t.Fatal("an unknown booster was not refused as ineligible", err)
	}
}

// A final pay saved while a refund was processing is paid by retrying the same
// decision once the refund finishes; the retry never pays twice.
func TestBoosterFinalPayRetryPaysAfterRefundFinishes(t *testing.T) {
	f := fulfillmentDB(t)
	ctx := t.Context()
	v := completedPayWork(t, f)
	now := time.Unix(f.auth.clock.Load(), 0)
	refund, err := f.auth.client.MoneyTransfer.Create().SetKind("refund").SetRequestHash(uuid.NewString()).SetOrderID(v.OrderID).SetReceiptID("").SetCaseID("").SetUserID(f.buyer.User.ID).SetAccount("wallet").SetCurrency("USD").SetNetwork("wallet").SetAmount("1.00").SetTerms("Synthetic refund still processing").SetRecipient(map[string]any{}).SetState("processing").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	pay, err := f.work.Earnings(ctx, f.admin, v.EarningsID, true)
	if err != nil {
		t.Fatal(err)
	}
	input := workapi.PayFinal{Version: pay.Version, AgreementID: pay.Agreement.ID, RefundsDigest: pay.RefundsDigest, RequestKey: uuid.NewString(), NetMinor: "600", Reason: "Part of the work was refunded to the customer", Release: true}
	set, err := f.work.FinalPay(ctx, f.admin, pay.ID, input)
	if err != nil {
		t.Fatal(err)
	}
	if set.Released != nil || !set.Final || boosterCash(t, f, f.booster.User.ID) != 0 {
		t.Fatal("final pay was paid while the refund was processing", set)
	}
	if _, err = refund.Update().SetState("confirmed").Save(ctx); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if _, err = f.work.FinalPay(ctx, f.admin, pay.ID, input); err != nil {
			t.Fatal(err)
		}
	}
	if boosterCash(t, f, f.booster.User.ID) != 600 {
		t.Fatal("the retried final pay was not paid exactly once", boosterCash(t, f, f.booster.User.ID))
	}
}
