//go:build integration

package integration

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/authaudit"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

const takeBackReason = "Checked the refund with the synthetic provider record."

func (f *paymentFixture) staffWallet(t *testing.T) payments.AdminWallet {
	t.Helper()
	wallet, err := f.store.InspectWallet(t.Context(), f.base.admin, f.base.buyer.User.ID)
	if err != nil {
		t.Fatal(err)
	}
	return wallet
}

func (f *paymentFixture) takeBack(t *testing.T, refund payments.WalletRefund) (payments.AdminWallet, error) {
	t.Helper()
	return f.store.TakeBackRefund(t.Context(), f.base.admin, f.base.buyer.User.ID, refund.RecordID, payments.TakeBackInput{RequestKey: uuid.NewString(), AmountMinor: refund.AmountMinor, Reason: takeBackReason, Checked: true})
}

// refundedTopup credits a US$20.00 top-up and then reports it refunded.
func (f *paymentFixture) refundedTopup(t *testing.T, policy, invoice, id string) nowpayments.Payment {
	t.Helper()
	p := topupMoney(f.topup(t, policy, invoice), invoice, id, "finished", "20")
	if r := f.reconcile(t, p); r.State != "settled" {
		t.Fatal(r.State, r.Issue)
	}
	p.Status = "refunded"
	if r := f.reconcile(t, p); r.Issue != "payment_reversed" {
		t.Fatal(r.State, r.Issue)
	}
	return p
}

// takenBack finds the entry by kind: the test clock gives every entry one time.
func takenBack(t *testing.T, entries []payments.WalletEntry) payments.WalletEntry {
	t.Helper()
	i := slices.IndexFunc(entries, func(e payments.WalletEntry) bool { return e.Kind == walletledger.KindTakeBack })
	if i < 0 {
		t.Fatalf("no take-back entry in %+v", entries)
	}
	return entries[i]
}

func (f *paymentFixture) move(t *testing.T, fn func(*ent.Tx) error) {
	t.Helper()
	if err := f.base.auth.service.SystemTransaction(t.Context(), fn); err != nil {
		t.Fatal(err)
	}
}

func TestTakeBackRefundOnceFromAvailableCashAndResume(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	user := f.base.buyer.User.ID
	policy := publishWalletPolicy(t, f)
	// Money that must stay as it is: a withdrawal hold and spending credit.
	f.move(t, func(tx *ent.Tx) error {
		return walletledger.Credit(ctx, tx, user, "fixture", uuid.NewString(), "1500", f.base.buyer.User.CreatedAt)
	})
	if _, err := f.store.RequestWithdrawal(ctx, f.base.buyer, payments.WalletWithdrawInput{RequestKey: uuid.NewString(), AmountMinor: "1000", SettingsVersion: 1, Currency: "usdtbsc", Network: "bsc", Address: "0x" + strings.Repeat("a", 40)}); err != nil {
		t.Fatal(err)
	}
	executeSQL(t, f.base.auth.db, "UPDATE wallets SET promo_minor=700")
	refunded := f.refundedTopup(t, policy, "1", "700")
	top := refunded.AttemptID
	view := f.cash(t, "2500", true)
	if r := view.Refunds; r == nil || !slices.Equal(r.AmountsMinor, []string{"2000"}) || r.MissingMinor != "0" {
		t.Fatalf("customer pause %+v", r)
	}
	wallet := f.staffWallet(t)
	if len(wallet.Refunds) != 1 || wallet.Refunds[0].TopupID != top || wallet.Refunds[0].AmountMinor != "2000" || wallet.Refunds[0].MissingMinor != "0" || wallet.Refunds[0].OtherPause || wallet.Refunds[0].PausedAt == nil {
		t.Fatalf("%+v", wallet.Refunds)
	}
	refund := wallet.Refunds[0]
	input := payments.TakeBackInput{RequestKey: uuid.NewString(), AmountMinor: "2000", Reason: takeBackReason, Checked: true}
	for name, c := range map[string]struct {
		who  *identity.Principal
		edit func(*payments.TakeBackInput)
		want error
	}{
		"customer":     {f.base.buyer, func(*payments.TakeBackInput) {}, identity.ErrForbidden},
		"own amount":   {f.base.admin, func(in *payments.TakeBackInput) { in.AmountMinor = "1" }, payments.ErrTopupChanged},
		"short reason": {f.base.admin, func(in *payments.TakeBackInput) { in.Reason = "  short  " }, payments.ErrInvalid},
		"not checked":  {f.base.admin, func(in *payments.TakeBackInput) { in.Checked = false }, payments.ErrInvalid},
	} {
		in := input
		c.edit(&in)
		if _, err := f.store.TakeBackRefund(ctx, c.who, user, refund.RecordID, in); !errors.Is(err, c.want) {
			t.Fatal(name, err)
		}
	}
	if _, err := f.store.TakeBackRefund(ctx, f.base.admin, f.base.admin.User.ID, refund.RecordID, input); !ent.IsNotFound(err) {
		t.Fatal("taken from another wallet", err)
	}
	f.base.auth.clock.Add(601)
	if _, err := f.takeBack(t, refund); !errors.Is(err, identity.ErrRecent) {
		t.Fatal("taken back without a recent verification", err)
	}
	f.base.auth.clock.Add(-601)
	f.cash(t, "2500", true)

	var wg sync.WaitGroup
	results := make(chan error, 4)
	keys := make(chan string, 4)
	for range 4 {
		wg.Go(func() {
			in := input
			in.RequestKey = uuid.NewString()
			_, err := f.store.TakeBackRefund(ctx, f.base.admin, user, refund.RecordID, in)
			if err == nil {
				keys <- in.RequestKey
			}
			results <- err
		})
	}
	wg.Wait()
	close(results)
	close(keys)
	won := 0
	for err := range results {
		if err == nil {
			won++
		} else if !errors.Is(err, payments.ErrRefundTaken) {
			t.Fatal(err)
		}
	}
	if won != 1 {
		t.Fatal("simultaneous take-backs", won)
	}
	// The same request again, after its answer was lost.
	input.RequestKey = <-keys
	if _, err := f.store.TakeBackRefund(ctx, f.base.admin, user, refund.RecordID, input); err != nil {
		t.Fatal(err)
	}
	view = f.cash(t, "500", false)
	if view.HeldMinor != "1000" || view.PromoAvailableMinor != "700" || view.Refunds != nil {
		t.Fatalf("held cash or spending credit changed: %+v", view.WalletBalance)
	}
	entry := takenBack(t, view.Entries)
	if entry.Kind != walletledger.KindTakeBack || entry.CashDelta != "-2000" || entry.Source.Kind != "topup" || entry.Source.ID != top || entry.Reason != "" || entry.ActorID != "" {
		t.Fatalf("customer entry %+v", entry)
	}
	if shown := shownTopup(t, view, top); shown.State != "taken_back" || shown.Notice == nil || shown.Notice.Kind != "taken_back" || shown.Notice.AmountMinor != "2000" || shown.Notice.Credited {
		t.Fatalf("%+v", shown)
	}
	public, err := json.Marshal(view)
	if err != nil || strings.Contains(string(public), takeBackReason) {
		t.Fatal("staff reason reached the customer", err)
	}
	wallet = f.staffWallet(t)
	if e := takenBack(t, wallet.Activity.Entries); len(wallet.Refunds) != 0 || e.Reason != takeBackReason || e.ActorID != f.base.admin.User.ID || !e.ActorStaff {
		t.Fatalf("%+v", wallet)
	}
	row := f.deposit(t, top)
	if p := row.Payments[0]; row.State != "taken_back" || p.Kind != "taken_back" || p.TakenBack == nil || p.TakenBack.AmountMinor != "2000" || p.TakenBack.Reason != takeBackReason || p.Creditable {
		t.Fatalf("%+v", row)
	}
	if f.listed(t, "review", top) || !f.listed(t, "taken_back", top) {
		t.Fatal("taken back top-up kept its old filter")
	}
	audits, err := f.base.auth.client.AuthAudit.Query().Where(authaudit.ActionEQ("payments.wallet_refund_taken_back"), authaudit.TargetIDEQ(user)).All(ctx)
	if err != nil || len(audits) != 1 || audits[0].ActorID != f.base.admin.User.ID || audits[0].Metadata["amount_minor"] != "2000" || audits[0].Metadata["wallet_resumed"] != "true" {
		t.Fatal("audit", audits, err)
	}
	// The provider reports the same refund again, and once without it.
	for _, status := range []string{"refunded", "finished"} {
		refunded.Status = status
		if r := f.reconcile(t, refunded); r.State != "closed" || r.Issue != "" {
			t.Fatal(r.State, r.Issue)
		}
	}
	f.cash(t, "500", false)
	if f.deposit(t, top).State != "taken_back" {
		t.Fatal("a later report reopened the top-up")
	}
	// An extra payment for this top-up can still be credited, and counts.
	f.reconcile(t, topupMoney(top, "1", "701", "finished", "20"))
	if !f.listed(t, "review", top) || f.listed(t, "taken_back", top) {
		t.Fatal("new money on a taken back top-up is hidden")
	}
	if _, err = f.credit(t, top, f.deposit(t, top).Payments[0]); err != nil {
		t.Fatal(err)
	}
	f.cash(t, "2500", false)
	if f.deposit(t, top).State != "settled" {
		t.Fatal("credited top-up still reads as taken back")
	}
}

func TestTakeBackRefundNeedsEnoughAvailableCash(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	policy := publishWalletPolicy(t, f)
	refunded := f.refundedTopup(t, policy, "1", "710")
	// The customer had spent 14 dollars; the spending credit must not count.
	executeSQL(t, f.base.auth.db, "UPDATE wallets SET available_minor=600,held_minor=9000,promo_minor=9000")
	view := f.cash(t, "600", true)
	if view.Refunds == nil || view.Refunds.MissingMinor != "1400" {
		t.Fatalf("%+v", view.Refunds)
	}
	refund := f.staffWallet(t).Refunds[0]
	if refund.MissingMinor != "1400" || f.deposit(t, refunded.AttemptID).Payments[0].MissingMinor != "1400" {
		t.Fatalf("%+v", refund)
	}
	if _, err := f.takeBack(t, refund); !errors.Is(err, walletledger.ErrInsufficient) {
		t.Fatal(err)
	}
	view = f.cash(t, "600", true)
	if view.HeldMinor != "9000" || view.PromoAvailableMinor != "9000" || slices.ContainsFunc(view.Entries, func(e payments.WalletEntry) bool { return e.Kind == walletledger.KindTakeBack }) {
		t.Fatalf("something was taken: %+v", view.WalletBalance)
	}
	// Topping up works while paused, and then the refund can be taken back.
	f.reconcile(t, topupMoney(f.topup(t, policy, "2"), "2", "711", "finished", "20"))
	f.cash(t, "2600", true)
	if _, err := f.takeBack(t, refund); err != nil {
		t.Fatal(err)
	}
	f.cash(t, "600", false)
	if err := f.base.auth.service.SystemTransaction(ctx, func(tx *ent.Tx) error {
		return walletledger.TakeBack(ctx, tx, f.base.buyer.User.ID, uuid.NewString(), 601, f.base.buyer.User.CreatedAt, walletledger.Metadata{})
	}); !errors.Is(err, walletledger.ErrInsufficient) {
		t.Fatal("a take-back went below zero", err)
	}
}

// Both credits of an overpaid payment come back together. A second refunded
// top-up keeps the wallet paused until it is taken back as well.
func TestTakeBackTwoRefundedTopups(t *testing.T) {
	f := paymentDB(t)
	policy := publishWalletPolicy(t, f)
	over := topupMoney(f.topup(t, policy, "1"), "1", "720", "finished", "25")
	f.reconcile(t, over)
	if _, err := f.credit(t, over.AttemptID, f.deposit(t, over.AttemptID).Payments[0]); err != nil {
		t.Fatal(err)
	}
	over.Status = "refunded"
	f.reconcile(t, over)
	f.base.auth.clock.Add(1)
	f.refundedTopup(t, policy, "2", "721")
	view := f.cash(t, "4500", true)
	if r := view.Refunds; r == nil || !slices.Equal(r.AmountsMinor, []string{"2500", "2000"}) {
		t.Fatalf("%+v", r)
	}
	refunds := f.staffWallet(t).Refunds
	if len(refunds) != 2 || refunds[0].TopupID != over.AttemptID || refunds[0].AmountMinor != "2500" || refunds[0].OtherPause {
		t.Fatalf("%+v", refunds)
	}
	wallet, err := f.takeBack(t, refunds[0])
	if err != nil || !wallet.Balance.Frozen || wallet.Balance.AvailableMinor != "2000" || len(wallet.Refunds) != 1 {
		t.Fatalf("%+v %v", wallet, err)
	}
	over.Status = "refunded"
	f.reconcile(t, over)
	wallet, err = f.takeBack(t, wallet.Refunds[0])
	if err != nil || wallet.Balance.Frozen || wallet.Balance.AvailableMinor != "0" || len(wallet.Refunds) != 0 {
		t.Fatalf("%+v %v", wallet, err)
	}
	taken := 0
	for _, e := range wallet.Activity.Entries {
		if e.Kind == walletledger.KindTakeBack {
			taken++
		}
	}
	if taken != 2 {
		t.Fatal("take-back entries", taken)
	}
}

// One top-up can hold a refunded payment next to one that still counts, and a
// pause for contradicted invoice terms outlives the take-back.
func TestTakeBackKeepsOtherCreditAndOtherPause(t *testing.T) {
	f := paymentDB(t)
	f.base.auth.alerts.seeded = []string{"payment_review"}
	policy := publishWalletPolicy(t, f)
	top := f.topup(t, policy, "1")
	f.reconcile(t, topupMoney(top, "1", "730", "finished", "20"))
	extra := topupMoney(top, "1", "731", "partially_paid", "5")
	f.reconcile(t, extra)
	if _, err := f.credit(t, top, f.deposit(t, top).Payments[0]); err != nil {
		t.Fatal(err)
	}
	extra.Status = "refunded"
	f.reconcile(t, extra)
	other := f.topup(t, policy, "2")
	f.reconcile(t, topupMoney(other, "2", "732", "finished", "20"))
	executeSQL(t, f.base.auth.db, "UPDATE wallet_topups SET state='terms_review' WHERE id=?", other)
	refunds := f.staffWallet(t).Refunds
	if len(refunds) != 1 || refunds[0].AmountMinor != "500" || !refunds[0].OtherPause || refunds[0].PausedAt != nil {
		t.Fatalf("%+v", refunds)
	}
	if f.cash(t, "4500", true).Refunds != nil {
		t.Fatal("the customer was told that the take-back resumes the wallet")
	}
	if _, err := f.takeBack(t, refunds[0]); err != nil {
		t.Fatal(err)
	}
	view := f.cash(t, "4000", true)
	if shown := shownTopup(t, view, top); shown.State != "settled" || shown.Notice == nil || shown.Notice.Kind != "taken_back" || shown.Notice.AmountMinor != "500" {
		t.Fatalf("%+v", shown)
	}
	if view.Refunds != nil {
		t.Fatalf("%+v", view.Refunds)
	}
}

// A top-up whose invoice contradicted its terms pauses the wallet only while
// its credit still counts: once that is taken back, nothing is left to review.
func TestTakeBackResumesWalletOfContradictedTopup(t *testing.T) {
	f := paymentDB(t)
	f.base.auth.alerts.seeded = []string{"payment_review"}
	policy := publishWalletPolicy(t, f)
	top := f.topup(t, policy, "1")
	payment := topupMoney(top, "1", "740", "finished", "20")
	f.reconcile(t, payment)
	executeSQL(t, f.base.auth.db, "UPDATE wallet_topups SET state='terms_review' WHERE id=?", top)
	executeSQL(t, f.base.auth.db, "UPDATE wallets SET frozen=TRUE")
	payment.Status = "refunded"
	f.reconcile(t, payment)
	refunds := f.staffWallet(t).Refunds
	if len(refunds) != 1 || refunds[0].AmountMinor != "2000" || refunds[0].OtherPause || refunds[0].PausedAt != nil {
		t.Fatalf("%+v", refunds)
	}
	if shown := f.deposit(t, top); shown.CreditedMinor != "2000" || len(shown.Payments) != 1 || shown.Payments[0].Kind != "refunded" || shown.Payments[0].ValueMinor != "2000" {
		t.Fatalf("%+v", shown)
	}
	if _, err := f.takeBack(t, refunds[0]); err != nil {
		t.Fatal(err)
	}
	if shown := f.deposit(t, top); shown.CreditedMinor != "0" || shown.Payments[0].Kind != "taken_back" || shown.Payments[0].ValueMinor != "2000" {
		t.Fatalf("%+v", shown)
	}
	f.reconcile(t, payment) // the same report again
	view := f.cash(t, "0", false)
	if shown := shownTopup(t, view, top); shown.Notice == nil || shown.Notice.Kind != "taken_back" || shown.Notice.AmountMinor != "2000" {
		t.Fatalf("%+v", shown)
	}
}

// The pause began with the first refund, also after that one was taken back, and
// a later refund after the wallet resumed begins a new one.
func TestPausedSinceSurvivesTakingBackTheFirstRefund(t *testing.T) {
	f := paymentDB(t)
	policy := publishWalletPolicy(t, f)
	var paid []nowpayments.Payment
	for i, id := range []string{"770", "771", "772"} {
		invoice := string(rune('1' + i))
		p := topupMoney(f.topup(t, policy, invoice), invoice, id, "finished", "20")
		f.reconcile(t, p)
		p.Status = "refunded"
		paid = append(paid, p)
	}
	refund := func(i int) int64 {
		f.base.auth.clock.Add(60)
		f.reconcile(t, paid[i])
		return f.base.auth.clock.Load()
	}
	since := func(want int64) payments.WalletRefund {
		t.Helper()
		refunds := f.staffWallet(t).Refunds
		for _, x := range refunds {
			if x.PausedAt == nil || x.PausedAt.Unix() != want {
				t.Fatal("wrong start of the pause", x.PausedAt, want)
			}
		}
		if len(refunds) == 0 {
			t.Fatal("no refund to take back")
		}
		f.base.auth.clock.Add(60)
		return refunds[0]
	}
	first := refund(0)
	refund(1)
	for range 2 { // the second refund pauses since the first one, too
		if _, err := f.takeBack(t, since(first)); err != nil {
			t.Fatal(err)
		}
	}
	f.cash(t, "2000", false)
	since(refund(2))
}

// How an order was paid (card #1076) is read from its purchase entry: taking a
// refunded top-up back later must not change it.
func TestTakeBackLeavesOrderFundingUnchanged(t *testing.T) {
	f := paymentDB(t)
	policy := publishWalletPolicy(t, f)
	f.refundedTopup(t, policy, "1", "760")
	executeSQL(t, f.base.auth.db, "UPDATE wallets SET frozen=FALSE")
	order := uuid.NewString()
	recordCreditPurchase(t, &fulfillmentFixture{orderFixture: f.base}, order, "400", "600")
	executeSQL(t, f.base.auth.db, "UPDATE wallets SET frozen=TRUE")
	funding := func() walletledger.CreditFunding {
		t.Helper()
		got, err := walletledger.OrderCredit(t.Context(), f.base.auth.client, order, "booster_earnings", uuid.NewString())
		if err != nil || got == nil {
			t.Fatal(got, err)
		}
		return *got
	}
	want := walletledger.CreditFunding{CreditMinor: "400", CashMinor: "600", TotalMinor: "1000"}
	if got := funding(); got != want {
		t.Fatalf("before %+v", got)
	}
	if _, err := f.takeBack(t, f.staffWallet(t).Refunds[0]); err != nil {
		t.Fatal(err)
	}
	f.cash(t, "0", false)
	if got := funding(); got != want {
		t.Fatalf("after %+v", got)
	}
}

// Each refunded top-up says whether cash covers it, also while another top-up
// keeps the wallet paused.
func TestCustomerSeesWhichRefundCashDoesNotCover(t *testing.T) {
	f := paymentDB(t)
	f.base.auth.alerts.seeded = []string{"payment_review"}
	policy := publishWalletPolicy(t, f)
	first, second := f.topup(t, policy, "1"), f.topup(t, policy, "2")
	paid := topupMoney(first, "1", "750", "finished", "20")
	again := topupMoney(second, "2", "751", "finished", "20")
	f.reconcile(t, paid)
	f.reconcile(t, again)
	executeSQL(t, f.base.auth.db, "UPDATE wallets SET available_minor=2500")
	paid.Status, again.Status = "refunded", "refunded"
	f.reconcile(t, paid)
	f.reconcile(t, again)
	view := f.cash(t, "2500", true)
	one, two := shownTopup(t, view, first).Notice, shownTopup(t, view, second).Notice
	if view.Refunds == nil || view.Refunds.MissingMinor != "1500" || one == nil || two == nil || one.Short == two.Short {
		t.Fatalf("%+v %+v %+v", view.Refunds, one, two)
	}
	other := f.topup(t, policy, "3")
	f.reconcile(t, topupMoney(other, "3", "752", "finished", "20"))
	executeSQL(t, f.base.auth.db, "UPDATE wallet_topups SET state='terms_review' WHERE id=?", other)
	executeSQL(t, f.base.auth.db, "UPDATE wallets SET available_minor=0")
	view = f.cash(t, "0", true)
	if view.Refunds != nil || !shownTopup(t, view, first).Notice.Short || !shownTopup(t, view, second).Notice.Short {
		t.Fatalf("%+v", view)
	}
}

func TestPausedWalletRefusesClaimedWithdrawalExceptOwnersRecord(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	_, pending := f.base.auth.staffLogin(t, "take-back-owner@example.test", identity.RoleOwner)
	_, _, token, owner := f.base.auth.enrollToken(t, pending)
	mux := http.NewServeMux()
	f.base.auth.service.Register(mux)
	f.store.Register(mux)
	reviewed := func(id string) payments.WalletWithdrawal {
		req := httptest.NewRequestWithContext(ctx, http.MethodGet, "/api/v1/admin/finance/withdrawals?withdrawal="+id, nil)
		req.AddCookie(&http.Cookie{Name: "bp-admin-session", Value: token, Secure: true, HttpOnly: true, SameSite: http.SameSiteLaxMode})
		response := httptest.NewRecorder()
		mux.ServeHTTP(response, req)
		var page struct{ Withdrawals []payments.WalletWithdrawal }
		if err := json.Unmarshal(response.Body.Bytes(), &page); err != nil || len(page.Withdrawals) != 1 {
			t.Fatal(response.Code, response.Body.String(), err)
		}
		return page.Withdrawals[0]
	}
	policy := publishWalletPolicy(t, f)
	refunded := topupMoney(f.topup(t, policy, "1"), "1", "740", "finished", "20")
	f.reconcile(t, refunded)
	claim := func(amount string) payments.WalletWithdrawal {
		w, err := f.store.RequestWithdrawal(ctx, f.base.buyer, payments.WalletWithdrawInput{RequestKey: uuid.NewString(), AmountMinor: amount, SettingsVersion: 1, Currency: "usdtbsc", Network: "bsc", Address: "0x" + strings.Repeat("a", 40)})
		if err == nil {
			w, err = f.store.DecideWithdrawal(ctx, f.base.admin, w.ID, payments.WalletDecision{}, true)
		}
		if err != nil {
			t.Fatal(err)
		}
		return w
	}
	sent, unsent := claim("1000"), claim("1000")
	proof := payments.WalletDecision{SentAt: &sent.CreatedAt, State: "completed", Confirm: true, TransactionHash: "0x" + strings.Repeat("e", 64)}
	// The owner's exception exists only for a paused wallet.
	early := proof
	early.Reason = "Sent before the wallet was paused."
	if _, err := f.store.DecideWithdrawal(ctx, owner, sent.ID, early, false); !errors.Is(err, payments.ErrConflict) {
		t.Fatal("owner recorded another person's active request", err)
	}
	// The pause arrives while the person who holds the request has the form open.
	refunded.Status = "refunded"
	f.base.auth.clock.Add(60)
	f.reconcile(t, refunded)
	pausedAt := time.Unix(f.base.auth.clock.Load(), 0)
	f.base.auth.clock.Add(60)
	if w := reviewed(sent.ID); w.Paused == nil || w.Paused.Refunds != 1 || w.Paused.AmountMinor != "2000" || w.PausedRecord != nil {
		t.Fatalf("%+v", w)
	}
	for name, c := range map[string]struct {
		who    *identity.Principal
		reason string
		want   error
	}{
		"administrator who holds it": {f.base.admin, "", walletledger.ErrFrozen},
		"administrator with reason":  {f.base.admin, early.Reason, walletledger.ErrFrozen},
		"owner without a reason":     {owner, "", walletledger.ErrFrozen},
		"owner with a short reason":  {owner, "sent", payments.ErrInvalid},
	} {
		in := proof
		in.Reason = c.reason
		if _, err := f.store.DecideWithdrawal(ctx, c.who, sent.ID, in, false); !errors.Is(err, c.want) {
			t.Fatal(name, err)
		}
	}
	if view := f.cash(t, "0", true); view.HeldMinor != "2000" {
		t.Fatal("a refused transfer changed the hold", view.HeldMinor)
	}
	for range 2 { // the second is the same request after a lost answer
		if w, err := f.store.DecideWithdrawal(ctx, owner, sent.ID, early, false); err != nil || w.Paused == nil || w.PausedRecord == nil {
			t.Fatal(w, err)
		}
	}
	reused := early
	if _, err := f.store.DecideWithdrawal(ctx, owner, unsent.ID, reused, false); !errors.Is(err, payments.ErrConflict) {
		t.Fatal("transaction hash reused", err)
	}
	view := f.cash(t, "0", true)
	if view.HeldMinor != "1000" || view.Refunds == nil || view.Refunds.AmountsMinor[0] != "2000" {
		t.Fatalf("%+v", view.Refunds)
	}
	public, err := json.Marshal(view)
	if err != nil || strings.Contains(string(public), early.Reason) || strings.Contains(string(public), "paused_record") {
		t.Fatal("staff detail reached the customer", err)
	}
	if w := reviewed(sent.ID); w.State != "completed" || w.Reason != "" || w.Paused == nil || w.PausedRecord == nil || w.PausedRecord.Reason != early.Reason || w.PausedRecord.CreatedAt.IsZero() {
		t.Fatalf("%+v", w)
	}
	audits, err := f.base.auth.client.AuthAudit.Query().Where(authaudit.ActionEQ("payments.wallet_withdrawal_recorded_paused"), authaudit.TargetIDEQ(sent.ID)).All(ctx)
	if err != nil || len(audits) != 1 || audits[0].Metadata["claimed_by"] != f.base.admin.User.ID || audits[0].Metadata["recorded_by"] != owner.User.ID || audits[0].Metadata["sent_at"] == "" || audits[0].Metadata["pause_cause"] != "refund" || audits[0].Metadata["paused_at"] != pausedAt.UTC().Format(time.RFC3339Nano) {
		t.Fatal("audit", audits, err)
	}
	// Releasing the hold still works, and gives the refund its money back.
	if _, err = f.store.DecideWithdrawal(ctx, f.base.admin, unsent.ID, payments.WalletDecision{State: "failed", Confirm: true, Reason: "Not sent."}, false); err != nil {
		t.Fatal(err)
	}
	if view = f.cash(t, "1000", true); view.HeldMinor != "0" || view.Refunds.MissingMinor != "1000" {
		t.Fatalf("%+v", view.Refunds)
	}
}
