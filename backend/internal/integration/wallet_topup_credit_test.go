//go:build integration

package integration

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/authaudit"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/privacy"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/sitecontent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

const creditReason = "Checked with the synthetic provider record."

// topup creates a US$20.00 top-up with its own invoice.
func (f *paymentFixture) topup(t *testing.T, policy, invoice string) string {
	t.Helper()
	top, err := f.store.CreateTopup(t.Context(), f.base.buyer, payments.WalletTopupInput{PolicyID: policy, RequestKey: uuid.NewString(), AmountMinor: "2000", SettingsVersion: 1})
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.base.auth.client.ExecContext(t.Context(), "UPDATE wallet_topups SET state='awaiting_payment',invoice_id=? WHERE id=?", invoice, top.ID); err != nil {
		t.Fatal(err)
	}
	return top.ID
}

func topupMoney(top, invoice, id, status, received string) nowpayments.Payment {
	return nowpayments.Payment{ID: id, InvoiceID: invoice, AttemptID: top, PriceAmount: "20", PriceCurrency: "usd", PayCurrency: "usdtbsc", Network: "bsc", PayAmount: "20", ActuallyPaid: nowpayments.Decimal(received), Status: status}
}

func (f *paymentFixture) deposit(t *testing.T, top string) payments.AdminTopup {
	t.Helper()
	page, err := f.store.Deposits(t.Context(), f.base.admin, "", "", "", top)
	if err != nil || len(page.Topups) != 1 {
		t.Fatal("deposit", page, err)
	}
	return page.Topups[0]
}

func (f *paymentFixture) credit(t *testing.T, top string, p payments.TopupPayment) (payments.WalletDeposits, error) {
	t.Helper()
	return f.store.CreditTopupPayment(t.Context(), f.base.admin, top, p.RecordID, payments.TopupCreditInput{RequestKey: uuid.NewString(), AmountMinor: p.ValueMinor, Reason: creditReason, Checked: true})
}

func (f *paymentFixture) cash(t *testing.T, want string, frozen bool) payments.WalletView {
	t.Helper()
	view, err := f.store.Wallet(t.Context(), f.base.buyer)
	if err != nil || view.AvailableMinor != want || view.Frozen != frozen {
		t.Fatalf("wallet %s frozen %v, want %s: %v", view.AvailableMinor, view.Frozen, want, err)
	}
	return view
}

func (f *paymentFixture) listed(t *testing.T, state, top string) bool {
	t.Helper()
	page, err := f.store.Deposits(t.Context(), f.base.admin, "", state, "", "")
	if err != nil {
		t.Fatal(err)
	}
	for _, v := range page.Topups {
		if v.ID == top {
			return true
		}
	}
	return false
}

func shownTopup(t *testing.T, view payments.WalletView, id string) payments.WalletTopup {
	t.Helper()
	for _, v := range view.Topups {
		if v.ID == id {
			return v
		}
	}
	t.Fatal("top-up missing from the customer's wallet", id)
	return payments.WalletTopup{}
}

func TestStaffCreditPartialTopupOnceAcrossRacesAndLaterReports(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	top := f.topup(t, publishWalletPolicy(t, f), "1")
	paid := topupMoney(top, "1", "700", "partially_paid", "7.129")
	if r := f.reconcile(t, paid); r.Issue != "underpaid" {
		t.Fatal(r.Issue)
	}
	row := f.deposit(t, top)
	if row.State != "review" || row.CreditedMinor != "0" || len(row.Payments) != 1 {
		t.Fatalf("%+v", row)
	}
	p := row.Payments[0]
	if p.Kind != "partial" || p.ValueMinor != "712" || !p.Creditable || p.ArrivedAt == nil || p.Credit != nil {
		t.Fatalf("%+v", p)
	}
	view := f.cash(t, "0", false)
	if n := view.Topups[0].Notice; n == nil || n.Kind != "partial" || n.AmountMinor != "712" || n.Credited {
		t.Fatal("customer notice", n)
	}
	input := payments.TopupCreditInput{RequestKey: uuid.NewString(), AmountMinor: "712", Reason: creditReason, Checked: true}
	credit := func(who *identity.Principal, edit func(*payments.TopupCreditInput)) error {
		in := input
		edit(&in)
		_, err := f.store.CreditTopupPayment(ctx, who, top, p.RecordID, in)
		return err
	}
	for name, c := range map[string]struct {
		who  *identity.Principal
		edit func(*payments.TopupCreditInput)
		want error
	}{
		"customer":     {f.base.buyer, func(*payments.TopupCreditInput) {}, identity.ErrForbidden},
		"own amount":   {f.base.admin, func(in *payments.TopupCreditInput) { in.AmountMinor = "2000" }, payments.ErrTopupChanged},
		"short reason": {f.base.admin, func(in *payments.TopupCreditInput) { in.Reason = "  short  " }, payments.ErrInvalid},
		"not checked":  {f.base.admin, func(in *payments.TopupCreditInput) { in.Checked = false }, payments.ErrInvalid},
	} {
		if err := credit(c.who, c.edit); !errors.Is(err, c.want) {
			t.Fatal(name, err)
		}
	}
	otherTop := f.topup(t, publishWalletPolicy(t, f), "2")
	if _, err := f.store.CreditTopupPayment(ctx, f.base.admin, otherTop, p.RecordID, input); !ent.IsNotFound(err) {
		t.Fatal("payment credited through another top-up", err)
	}
	f.cash(t, "0", false)

	var wg sync.WaitGroup
	results := make(chan error, 4)
	for range 4 {
		wg.Go(func() {
			results <- credit(f.base.admin, func(in *payments.TopupCreditInput) { in.RequestKey = uuid.NewString() })
		})
	}
	wg.Wait()
	close(results)
	won := 0
	for err := range results {
		if err == nil {
			won++
		} else if !errors.Is(err, payments.ErrTopupCredited) {
			t.Fatal(err)
		}
	}
	if won != 1 {
		t.Fatal("simultaneous credits", won)
	}
	view = f.cash(t, "712", false)
	shown := shownTopup(t, view, top)
	if n := shown.Notice; shown.State != "settled" || n == nil || !n.Credited || n.Kind != "partial" || n.AmountMinor != "712" {
		t.Fatal("credited notice", shown)
	}
	if len(view.Entries) != 1 || view.Entries[0].Kind != "topup" || view.Entries[0].Source.ID != top || view.Entries[0].Reason != "" || view.Entries[0].ActorID != "" {
		t.Fatalf("customer entry %+v", view.Entries)
	}
	public, err := json.Marshal(view)
	if err != nil || strings.Contains(string(public), creditReason) {
		t.Fatal("staff reason reached the customer", err)
	}
	row = f.deposit(t, top)
	if c := row.Payments[0].Credit; row.CreditedMinor != "712" || c == nil || c.Reason != creditReason || c.AmountMinor != "712" || row.Payments[0].Creditable {
		t.Fatalf("%+v", row)
	}
	if f.listed(t, "review", top) || !f.listed(t, "settled", top) {
		t.Fatal("credited top-up kept its old filter")
	}
	audits, err := f.base.auth.client.AuthAudit.Query().Where(authaudit.ActionEQ("payments.wallet_topup_credited"), authaudit.TargetIDEQ(top)).All(ctx)
	if err != nil || len(audits) != 1 || audits[0].ActorID != f.base.admin.User.ID || audits[0].Metadata["amount_minor"] != "712" || strings.Contains(fmt.Sprint(audits[0].Metadata), creditReason) {
		t.Fatal("audit", audits, err)
	}

	// The provider reports the same payment again, then more money on it.
	if r := f.reconcile(t, paid); r.State != "settled" || r.Issue != "" {
		t.Fatal(r.State, r.Issue)
	}
	paid.Status, paid.ActuallyPaid = "finished", "20"
	if r := f.reconcile(t, paid); r.State != "exception" || r.Issue != "funds_review" {
		t.Fatal("grown payment hidden or credited", r.State, r.Issue)
	}
	f.cash(t, "712", false)
	// Another payment for the same top-up is an extra one, never automatic.
	if r := f.reconcile(t, topupMoney(top, "1", "701", "finished", "20")); r.Issue != "duplicate_funds" {
		t.Fatal(r.Issue)
	}
	f.cash(t, "712", false)
	// A refund after the staff credit pauses the wallet, as after an automatic one.
	paid.Status = "refunded"
	if r := f.reconcile(t, paid); r.Issue != "payment_reversed" {
		t.Fatal(r.Issue)
	}
	view = f.cash(t, "712", true)
	if n := shownTopup(t, view, top).Notice; n == nil || n.Kind != "refunded" {
		t.Fatal(n)
	}
}

func TestStaffCreditLateExtraAndSurplusMoney(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	policy := publishWalletPolicy(t, f)

	late := f.topup(t, policy, "1")
	f.reconcile(t, topupMoney(late, "1", "800", "expired", "20"))
	p := f.deposit(t, late).Payments[0]
	if p.Kind != "late" || p.ValueMinor != "2000" {
		t.Fatalf("%+v", p)
	}
	if _, err := f.credit(t, late, p); err != nil {
		t.Fatal(err)
	}
	f.cash(t, "2000", false)

	over := f.topup(t, policy, "2")
	if r := f.reconcile(t, topupMoney(over, "2", "810", "finished", "25.0059")); r.State != "settled" || r.Issue != "overpaid" {
		t.Fatal(r.State, r.Issue)
	}
	f.cash(t, "4000", false)
	row := f.deposit(t, over)
	if row.State != "settled" || row.CreditedMinor != "2000" || row.Payments[0].Kind != "overpaid" || row.Payments[0].ValueMinor != "500" {
		t.Fatalf("%+v", row)
	}
	if !f.listed(t, "review", over) || f.listed(t, "settled", over) {
		t.Fatal("surplus is not in Finance review")
	}
	if _, err := f.credit(t, over, row.Payments[0]); err != nil {
		t.Fatal(err)
	}
	f.cash(t, "4500", false)
	if row = f.deposit(t, over); row.CreditedMinor != "2500" || row.Payments[0].Credit == nil {
		t.Fatalf("%+v", row)
	}
	if r := f.reconcile(t, topupMoney(over, "2", "810", "finished", "25.0059")); r.State != "settled" || r.Issue != "" {
		t.Fatal(r.State, r.Issue)
	}
	f.cash(t, "4500", false)

	// Under a cent extra is not worth a review.
	dust := f.topup(t, policy, "3")
	if r := f.reconcile(t, topupMoney(dust, "3", "820", "finished", "20.0001")); r.State != "settled" || r.Issue != "" {
		t.Fatal(r.State, r.Issue)
	}
	if f.listed(t, "review", dust) || len(f.deposit(t, dust).Payments) != 0 {
		t.Fatal("dust listed")
	}
	f.cash(t, "6500", false)

	// The row on live: credited automatically, then a second, partly paid payment
	// recorded as duplicate_funds before this feature existed.
	f.reconcile(t, topupMoney(dust, "3", "821", "partially_paid", "4"))
	row = f.deposit(t, dust)
	if len(row.Payments) != 1 || row.Payments[0].Kind != "extra_partial" || row.Payments[0].ValueMinor != "400" || !f.listed(t, "review", dust) {
		t.Fatalf("%+v", row)
	}
	stale := row.Payments[0]
	f.reconcile(t, topupMoney(dust, "3", "821", "finished", "20"))
	if _, err := f.credit(t, dust, stale); !errors.Is(err, payments.ErrTopupChanged) {
		t.Fatal("stale amount credited", err)
	}
	full := f.deposit(t, dust).Payments[0]
	if full.Kind != "extra_full" || full.ValueMinor != "2000" {
		t.Fatalf("%+v", full)
	}
	f.base.auth.clock.Add(601)
	if _, err := f.credit(t, dust, full); !errors.Is(err, identity.ErrRecent) {
		t.Fatal("credit without a recent verification", err)
	}
	f.base.auth.clock.Add(-601)
	in := payments.TopupCreditInput{RequestKey: uuid.NewString(), AmountMinor: full.ValueMinor, Reason: creditReason, Checked: true}
	for range 2 { // the second is the same request after a lost answer
		if _, err := f.store.CreditTopupPayment(ctx, f.base.admin, dust, full.RecordID, in); err != nil {
			t.Fatal(err)
		}
	}
	f.cash(t, "8500", false)

	// An extra payment refunded before anyone credited it has nothing to credit.
	extra := topupMoney(late, "1", "801", "finished", "20")
	f.reconcile(t, extra)
	offered := f.deposit(t, late).Payments[0]
	extra.Status = "refunded"
	if r := f.reconcile(t, extra); r.State != "closed" {
		t.Fatal(r.State, r.Issue)
	}
	if _, err := f.credit(t, late, offered); !errors.Is(err, payments.ErrTopupChanged) {
		t.Fatal("refunded payment credited", err)
	}
	f.cash(t, "8500", false)
	if f.listed(t, "review", late) {
		t.Fatal("refunded extra payment still waits")
	}
}

// A refund before any credit stops the automatic credit of the next payment;
// staff can still credit that one, and the wallet must not pause afterwards.
func TestStaffCreditAfterEarlierUncreditedRefund(t *testing.T) {
	f := paymentDB(t)
	top := f.topup(t, publishWalletPolicy(t, f), "1")
	first := topupMoney(top, "1", "900", "refunded", "20")
	f.reconcile(t, first)
	second := topupMoney(top, "1", "901", "finished", "20")
	f.reconcile(t, second)
	f.cash(t, "0", false)
	row := f.deposit(t, top)
	if len(row.Payments) != 2 || row.Payments[0].Kind != "full" || row.Payments[1].Kind != "refunded_unpaid" || row.Payments[1].Creditable {
		t.Fatalf("%+v", row)
	}
	if _, err := f.credit(t, top, row.Payments[0]); err != nil {
		t.Fatal(err)
	}
	f.reconcile(t, second)
	f.reconcile(t, first)
	f.cash(t, "2000", false)
	if f.listed(t, "review", top) {
		t.Fatal("settled top-up still waits")
	}
}

// A refund stays a refund when a later answer omits it.
func TestStaffCreditNeverOffersMoneyOnceRefunded(t *testing.T) {
	f := paymentDB(t)
	top := f.topup(t, publishWalletPolicy(t, f), "1")
	f.reconcile(t, topupMoney(top, "1", "920", "finished", "20"))
	extra := topupMoney(top, "1", "921", "refunded", "20")
	f.reconcile(t, extra)
	extra.Status = "finished"
	if r := f.reconcile(t, extra); r.State != "closed" || r.RefundedAt == nil || r.FirstPaidAt == nil {
		t.Fatal(r.State, r.Issue)
	}
	if row := f.deposit(t, top); len(row.Payments) != 0 {
		t.Fatalf("%+v", row)
	}
	f.cash(t, "2000", false)
}

// Less than a cent has nothing to credit: staff see why, and the customer is
// told neither that money was added nor that it will be.
func TestStaffCreditTooSmallPayment(t *testing.T) {
	f := paymentDB(t)
	top := f.topup(t, publishWalletPolicy(t, f), "1")
	f.reconcile(t, topupMoney(top, "1", "930", "partially_paid", "0.005"))
	p := f.deposit(t, top).Payments[0]
	if p.Kind != "too_small" || p.Creditable || p.Unanswered {
		t.Fatalf("%+v", p)
	}
	if _, err := f.credit(t, top, p); !errors.Is(err, payments.ErrTopupChanged) {
		t.Fatal(err)
	}
	if n := shownTopup(t, f.cash(t, "0", false), top).Notice; n != nil {
		t.Fatal(n)
	}
}

// The Finance page's own list names a credited top-up with an uncredited
// surplus too, and money that arrives after a staff credit holds an erasure.
func TestStaffCreditOpenMoneyListedAndHoldsErasure(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	// Before any top-up: the sign-in helper would run its queued jobs.
	_, reviewer := f.base.auth.staffLogin(t, "topup-list-reviewer@example.test", identity.RoleAdmin)
	_, _, token, _ := f.base.auth.enrollToken(t, reviewer)
	policy := publishWalletPolicy(t, f)
	top := f.topup(t, policy, "1")
	f.reconcile(t, topupMoney(top, "1", "940", "finished", "25"))
	mux := http.NewServeMux()
	f.base.auth.service.Register(mux)
	f.store.Register(mux)
	req := httptest.NewRequestWithContext(ctx, http.MethodGet, "/api/v1/admin/finance/wallet-topups", nil)
	req.AddCookie(&http.Cookie{Name: "bp-admin-session", Value: token, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode})
	response := httptest.NewRecorder()
	mux.ServeHTTP(response, req)
	var list struct {
		Topups []struct{ ID, State string }
	}
	if err := json.Unmarshal(response.Body.Bytes(), &list); err != nil || len(list.Topups) != 1 || list.Topups[0].ID != top || list.Topups[0].State != "review" {
		t.Fatal(response.Code, response.Body.String(), err)
	}

	partial := topupMoney(f.topup(t, policy, "2"), "2", "941", "partially_paid", "5")
	f.reconcile(t, partial)
	for _, id := range []string{top, partial.AttemptID} {
		if _, err := f.credit(t, id, f.deposit(t, id).Payments[0]); err != nil {
			t.Fatal(err)
		}
	}
	partial.ActuallyPaid = "6"
	if r := f.reconcile(t, partial); r.State != "exception" || r.Issue != "funds_review" {
		t.Fatal(r.State, r.Issue)
	}
	client, clock := f.base.auth.client, func() time.Time { return time.Unix(f.base.auth.clock.Load(), 0) }
	owner := privacyOwner(t, f.base)
	retention, err := sitecontent.New(client, f.base.auth.service, clock).Save(ctx, owner, "retention", sitecontent.Input{Data: retentionData(), Label: "credit", Publish: true})
	if err != nil {
		t.Fatal(err)
	}
	store := privacy.New(client, f.base.auth.service, clock)
	request, err := store.Request(ctx, f.base.buyer, privacy.RequestInput{PolicyID: retention.ReleaseID, Accept: true})
	if err != nil {
		t.Fatal(err)
	}
	// Leave only the late money open.
	for _, statement := range []string{"UPDATE wallets SET available_minor=0", "UPDATE orders SET state='cancelled'", "UPDATE conversations SET state='resolved'"} {
		executeSQL(t, f.base.auth.db, statement)
	}
	// A failed read replaces the issue and must not release the hold.
	for _, step := range []struct{ issue, want string }{{"funds_review", "held"}, {"provider_unavailable", "held"}, {"", "reviewed"}} {
		executeSQL(t, f.base.auth.db, "UPDATE payment_records SET issue=? WHERE state='exception'", step.issue)
		request, err = store.Update(ctx, owner, request.ID, true, privacy.Change{Version: request.Version, Action: "review", PolicyID: retention.ReleaseID})
		if err != nil || request.State != step.want {
			t.Fatal("erasure hold", step, request.State, err)
		}
	}
}

// A frozen wallet can receive the customer's own money but stays frozen.
func TestStaffCreditKeepsWalletPaused(t *testing.T) {
	f := paymentDB(t)
	top := f.topup(t, publishWalletPolicy(t, f), "1")
	f.reconcile(t, topupMoney(top, "1", "950", "partially_paid", "5"))
	if err := f.base.auth.service.SystemTransaction(t.Context(), func(tx *ent.Tx) error {
		return walletledger.Freeze(t.Context(), tx, f.base.buyer.User.ID)
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := f.credit(t, top, f.deposit(t, top).Payments[0]); err != nil {
		t.Fatal(err)
	}
	f.cash(t, "500", true)
}

// Card #17: an older schema never starts this application, a payment has one
// credit row at most, and the migration keeps existing top-ups.
func TestWalletTopupCreditsMigrationStartupReadiness(t *testing.T) {
	ctx := t.Context()
	db := testDB(t)
	r := runner(t, db)
	if err := r.Apply(ctx, 70); err != nil {
		t.Fatal(err)
	}
	insertBare(t, db, "wallet_topups", map[string]any{"id": "kept", "user_id": "person", "request_key": "key", "state": "settled"})
	insertBare(t, db, "payment_records", map[string]any{"id": "refunded", "payment_id": "1"})
	insertBare(t, db, "payment_records", map[string]any{"id": "empty", "payment_id": "2"})
	at := func(day int) time.Time { return time.Date(2026, 12, day, 0, 0, 0, 0, time.UTC) }
	for i, v := range []struct{ record, status, paid string }{
		{"refunded", "waiting", "0"}, {"refunded", "finished", "20.5"}, {"refunded", "refunded", "20.5"}, {"refunded", "finished", "20.5"}, {"empty", "waiting", "0e-8"}, {"empty", "waiting", ""},
	} {
		insertBare(t, db, "payment_observations", map[string]any{"id": strconv.Itoa(i), "record_id": v.record, "version": i, "data": fmt.Sprintf(`{"Status":%q,"ActuallyPaid":%q}`, v.status, v.paid), "created_at": at(i + 1)})
	}
	if err := database.Ready(ctx, db); err == nil {
		t.Fatal("the previous schema must not start this application")
	}
	if err := r.Apply(ctx, 71); err != nil {
		t.Fatal(err)
	}
	var kept int
	if err := db.QueryRowContext(ctx, "SELECT COUNT(*) FROM wallet_topups WHERE id='kept' AND state='settled'").Scan(&kept); err != nil || kept != 1 {
		t.Fatal("the migration changed an existing top-up:", kept, err)
	}
	var paid, refunded sql.NullTime
	if err := db.QueryRowContext(ctx, "SELECT first_paid_at,refunded_at FROM payment_records WHERE id='refunded'").Scan(&paid, &refunded); err != nil || !paid.Time.Equal(at(2)) || !refunded.Time.Equal(at(3)) {
		t.Fatal("what the provider reported before was not kept", paid, refunded, err)
	}
	if err := db.QueryRowContext(ctx, "SELECT first_paid_at,refunded_at FROM payment_records WHERE id='empty'").Scan(&paid, &refunded); err != nil || paid.Valid || refunded.Valid {
		t.Fatal("a payment without money looks paid", paid, refunded, err)
	}
	insertBare(t, db, "wallet_topup_credits", map[string]any{"record_id": "payment"})
	if _, err := db.ExecContext(ctx, "INSERT INTO wallet_topup_credits(record_id,topup_id,kind,amount_minor,request_key,actor_id,reason,created_at) VALUES ('payment','t','late',1,'k','a','r',NOW())"); err == nil {
		t.Fatal("one payment was credited twice")
	}
	if err := r.Down(ctx, 1); err == nil || !strings.Contains(err.Error(), "staff top-up credits are forward-only") {
		t.Fatal("rollback must be refused:", err)
	}
	if err := r.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("migrated schema must pass actual API/worker startup readiness:", err)
	}
}
