//go:build integration

package integration

import (
	"errors"
	"fmt"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/jobs"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments/nowpayments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

func publishWalletPolicy(t *testing.T, f *paymentFixture) string {
	t.Helper()
	ctx := t.Context()
	view, err := f.store.Settings(ctx, f.base.admin)
	if err != nil {
		t.Fatal(err)
	}
	draft := view.Published.Data
	draft.Method = "wallet"
	draft.FeeMode = "merchant"
	draft.RateMode = "floating"
	updated, err := f.store.SavePolicy(ctx, f.base.admin, payments.PolicyInput{Version: view.Version, Action: "publish", Data: draft})
	if err != nil || updated.Published == nil || updated.Published.Data.FeeMode != "customer" || updated.Published.Data.RateMode != "fixed" {
		t.Fatal("staff overrode funding terms through the agreement editor", err)
	}
	return updated.Published.ID
}

func TestWalletFundingSettingsEvidenceAndPrivacy(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	wallet, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || wallet.AvailableMinor != "0" || wallet.Settings.Version != 1 || wallet.Settings.MinTopupMinor != "1000" || wallet.Settings.MinWithdrawMinor != "1000" || wallet.Settings.FeeMode != "customer" || wallet.Settings.RateMode != "fixed" {
		t.Fatal("wallet defaults", wallet, err)
	}
	key := uuid.NewString()
	input := payments.WalletTopupInput{PolicyID: f.policy.ID, RequestKey: key, AmountMinor: "2000", SettingsVersion: 1}
	if wallet.FundingAvailable {
		t.Fatal("funding shown before wallet agreement")
	}
	if _, err = f.store.CreateTopup(ctx, f.base.buyer, input); !errors.Is(err, payments.ErrUnavailable) {
		t.Fatal("pre-wallet funding", err)
	}
	walletID := publishWalletPolicy(t, f)
	if _, err = f.store.CreateTopup(ctx, f.base.buyer, input); !errors.Is(err, payments.ErrConflict) {
		t.Fatal("stale reviewed agreement", err)
	}
	input.PolicyID = walletID
	top, err := f.store.CreateTopup(ctx, f.base.buyer, input)
	if err != nil {
		t.Fatal(err)
	}
	publishWalletPolicy(t, f) // A replay recovers the original funding request across policy publication.
	same, err := f.store.CreateTopup(ctx, f.base.buyer, input)
	if err != nil || same.ID != top.ID {
		t.Fatal("idempotency", err)
	}
	input.AmountMinor = "3000"
	if _, err = f.store.CreateTopup(ctx, f.base.buyer, input); !errors.Is(err, payments.ErrConflict) {
		t.Fatal("key changed amount", err)
	}
	cfg := wallet.Settings
	cfg.RateMode = "floating"
	cfg.FeeMode = "merchant"
	if _, err = f.store.SaveWalletSettings(ctx, f.base.admin, cfg); !errors.Is(err, identity.ErrForbidden) {
		t.Fatal("staff changed wallet settings", err)
	}
	if wallet.Settings.UpdatedAt != nil {
		t.Fatal("settings never saved after migration 66 must carry no save time", wallet.Settings.UpdatedAt)
	}
	owner := privacyOwner(t, f.base)
	saved, err := f.store.SaveWalletSettings(ctx, owner, cfg)
	if err != nil {
		t.Fatal(err)
	}
	if saved.UpdatedAt == nil || saved.UpdatedAt.IsZero() {
		t.Fatal("an owner save must record its time (card #570)")
	}
	// The worker must use the accepted settings even after an owner change.
	job := jobs.Job{Payload: []byte(fmt.Sprintf(`{"topup_id":%q}`, top.ID))}
	for range 2 {
		if err = f.store.WalletInvoiceHandler()(ctx, job); err != nil {
			t.Fatal(err)
		}
	}
	if f.provider.calls != 1 || !f.provider.requests[0].FeePaidByUser || !f.provider.requests[0].FixedRate || !f.provider.requests[0].WalletTopup {
		t.Fatal("invoice sent with incorrect terms or replayed")
	}
	evidence := nowpayments.Payment{ID: "700", InvoiceID: "1", AttemptID: top.ID, PriceAmount: "20", PriceCurrency: "usd", PayCurrency: "usdtbsc", Network: "bsc", PayAmount: "20.3", ActuallyPaid: "20", Status: "finished"}
	wrong := evidence
	wrong.PriceAmount = "21"
	if r := f.reconcile(t, wrong); r.Issue != "price_mismatch" {
		t.Fatal("unexpected price matched", r.Issue)
	}
	heldView, e := f.store.Wallet(ctx, f.base.buyer)
	if e != nil || heldView.Topups[0].State != "review" || heldView.Topups[0].CheckoutURL != "" {
		t.Fatal("mismatch kept pay link", heldView, e)
	}
	if r := f.reconcile(t, evidence); r.Issue != "underpaid" {
		t.Fatal("short payment allocated", r.Issue)
	}
	evidence.PriceAmount = "21"
	evidence.ActuallyPaid = "20.3"
	if r := f.reconcile(t, evidence); r.Issue != "price_mismatch" {
		t.Fatal(r.Issue)
	}
	evidence.PriceAmount = "20"
	evidence.Status = "confirmed"
	f.reconcile(t, evidence)
	zero, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || zero.AvailableMinor != "0" {
		t.Fatal("nonfinal funds available", err)
	}
	evidence.Status = "finished"
	f.reconcile(t, evidence)
	f.reconcile(t, evidence)
	otherPayment := evidence
	otherPayment.ID = "701"
	if r := f.reconcile(t, otherPayment); r.Issue != "duplicate_funds" {
		t.Fatal("duplicate funds not flagged", r.Issue)
	}
	balance, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || balance.AvailableMinor != "2000" || len(balance.Entries) != 1 {
		t.Fatal("credit not exactly once", balance, err)
	}
	private, err := f.store.Wallet(ctx, f.base.other)
	if err != nil || private.AvailableMinor != "0" || len(private.Topups) != 0 || len(private.Entries) != 0 {
		t.Fatal("customer isolation", private, err)
	}
	evidence.Status = "refunded"
	f.reconcile(t, evidence)
	balance, err = f.store.Wallet(ctx, f.base.buyer)
	if err != nil || !balance.Frozen || balance.AvailableMinor != "2000" {
		t.Fatal("reversal lost funds/review", balance, err)
	}
}

func TestWalletWithdrawalConcurrencyAndManualProof(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	err := f.base.auth.service.SystemTransaction(ctx, func(tx *ent.Tx) error {
		return walletledger.Credit(ctx, tx, f.base.buyer.User.ID, "fixture", uuid.NewString(), "1500", f.base.buyer.User.CreatedAt)
	})
	if err != nil {
		t.Fatal(err)
	}
	input := payments.WalletWithdrawInput{AmountMinor: "1000", SettingsVersion: 1, Currency: "usdtbsc", Network: "bsc", Address: "0x" + strings.Repeat("a", 40)}
	type result struct {
		row payments.WalletWithdrawal
		err error
	}
	replies := make(chan result, 2)
	var wg sync.WaitGroup
	for range 2 {
		wg.Go(func() {
			req := input
			req.RequestKey = uuid.NewString()
			row, e := f.store.RequestWithdrawal(ctx, f.base.buyer, req)
			replies <- result{row, e}
		})
	}
	wg.Wait()
	close(replies)
	var held payments.WalletWithdrawal
	failed := 0
	for reply := range replies {
		if reply.err != nil {
			if !errors.Is(reply.err, walletledger.ErrInsufficient) {
				t.Fatal(reply.err)
			}
			failed++
		} else {
			held = reply.row
		}
	}
	if failed != 1 || held.ID == "" {
		t.Fatal("overspend under concurrent holds")
	}
	reason := payments.WalletDecision{State: "failed", Reason: "Destination requires a new request.", Confirm: true}
	if _, err = f.store.DecideWithdrawal(ctx, f.base.admin, held.ID, reason, false); err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.DecideWithdrawal(ctx, f.base.admin, held.ID, reason, false); err != nil {
		t.Fatal(err)
	}
	after, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || after.AvailableMinor != "1500" || after.HeldMinor != "0" {
		t.Fatal("release", after, err)
	}
	input.RequestKey = uuid.NewString()
	held, err = f.store.RequestWithdrawal(ctx, f.base.buyer, input)
	if err != nil {
		t.Fatal(err)
	}
	proof := payments.WalletDecision{SentAt: &held.CreatedAt, State: "completed", Confirm: true, TransactionHash: "0x" + strings.Repeat("a", 64)}
	if _, err = f.store.DecideWithdrawal(ctx, f.base.admin, held.ID, proof, false); !errors.Is(err, payments.ErrConflict) {
		t.Fatal("completed without claim", err)
	}
	if _, err = f.store.DecideWithdrawal(ctx, f.base.admin, held.ID, payments.WalletDecision{}, true); err != nil {
		t.Fatal(err)
	}
	invalid := proof
	invalid.SentAt = nil
	if _, err = f.store.DecideWithdrawal(ctx, f.base.admin, held.ID, invalid, false); !errors.Is(err, payments.ErrInvalid) {
		t.Fatal("missing transfer time", err)
	}
	if _, err = f.store.DecideWithdrawal(ctx, f.base.admin, held.ID, proof, false); err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.DecideWithdrawal(ctx, f.base.admin, held.ID, proof, false); err != nil {
		t.Fatal(err)
	}
	after, err = f.store.Wallet(ctx, f.base.buyer)
	if err != nil || after.AvailableMinor != "500" || after.HeldMinor != "0" || after.Withdrawals[0].ClaimedBy != "" {
		t.Fatal("capture", after, err)
	}
	if _, err = f.store.DecideWithdrawal(ctx, f.base.admin, held.ID, reason, false); !errors.Is(err, payments.ErrConflict) {
		t.Fatal("captured hold released", err)
	}
	staff, err := f.store.InspectWallet(ctx, f.base.admin, f.base.buyer.User.ID)
	if err != nil {
		t.Fatal(err)
	}
	counts := map[string]int{}
	for _, entry := range staff.Activity.Entries {
		switch entry.Kind {
		case "withdrawal_hold":
			counts[entry.Kind]++
			if entry.ActorID != f.base.buyer.User.ID {
				t.Fatal("hold lost request actor", entry)
			}
		case "withdrawal_release", "withdrawal_completed":
			counts[entry.Kind]++
			if entry.ActorID != f.base.admin.User.ID || entry.Kind == "withdrawal_release" && entry.Reason != reason.Reason {
				t.Fatal("withdrawal decision lost immutable attribution", entry)
			}
		}
	}
	if counts["withdrawal_hold"] != 2 || counts["withdrawal_release"] != 1 || counts["withdrawal_completed"] != 1 {
		t.Fatal("withdrawal retry recorded another movement", counts)
	}
	for _, entry := range after.Entries {
		if entry.ActorID != "" || entry.Reason != "" || entry.Person != nil {
			t.Fatal("customer activity exposed private actor or reason", entry)
		}
	}
}

func TestWalletUncertainInvoiceRecoveredFromAuthenticatedRead(t *testing.T) {
	f := paymentDB(t)
	policyID := publishWalletPolicy(t, f)
	ctx := t.Context()
	input := payments.WalletTopupInput{PolicyID: policyID, RequestKey: uuid.NewString(), AmountMinor: "1234", SettingsVersion: 1}
	top, err := f.store.CreateTopup(ctx, f.base.buyer, input)
	if err != nil {
		t.Fatal(err)
	}
	f.provider.ambiguous = true
	job := jobs.Job{Payload: []byte(fmt.Sprintf(`{"topup_id":%q}`, top.ID))}
	if err = f.store.WalletInvoiceHandler()(ctx, job); err != nil {
		t.Fatal(err)
	}
	view, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || len(view.Topups) != 1 || view.Topups[0].State != "uncertain" || view.Topups[0].CheckoutURL != "" {
		t.Fatal("uncertain top-up after create", view, err)
	}
	alerts := f.base.auth.alerts
	alerts.ahead = 29 * time.Minute
	alerts.waiting(t, "payment_review", 0)
	alerts.ahead = 31 * time.Minute
	if got := alerts.waiting(t, "payment_review", 1)[0]; got.Title != "Needs you: payment review, USD 12.34" || got.Lines[0] != "The payment provider did not confirm that it created this payment request." {
		t.Fatalf("%+v", got)
	}
	p := nowpayments.Payment{ID: "911", InvoiceID: "1", AttemptID: top.ID, Status: "waiting", PriceAmount: "12.34", PriceCurrency: "usd", PayAmount: "13", ActuallyPaid: "0", PayCurrency: "usdtbsc", Network: "bsc"}
	f.reconcile(t, p)
	view, err = f.store.Wallet(ctx, f.base.buyer)
	if err != nil || view.Topups[0].State != "awaiting_payment" || view.Topups[0].CheckoutURL != "https://nowpayments.io/payment/?iid=1" {
		t.Fatal("read-only recovery", view, err)
	}
	alerts.waiting(t, "payment_review", 0)
	if err = f.store.WalletInvoiceHandler()(ctx, job); err != nil || f.provider.calls != 1 {
		t.Fatal("uncertain invoice replayed", err)
	}
	// A reversal before credit remains terminal across a temporary provider read failure.
	p.Status = "refunded"
	p.ActuallyPaid = "13"
	f.reconcile(t, p)
	rec := f.record(t, p)
	f.provider.readError = nowpayments.ErrUnavailable
	if err = f.store.Reconcile(ctx, rec); !errors.Is(err, nowpayments.ErrUnavailable) {
		t.Fatal(err)
	}
	f.provider.readError = nil
	p.Status = "finished"
	f.reconcile(t, p)
	view, err = f.store.Wallet(ctx, f.base.buyer)
	if err != nil || view.AvailableMinor != "0" || view.Topups[0].State != "review" {
		t.Fatal("reversed deposit credited", view, err)
	}
}

func TestWalletWithdrawalRejectsWrongProofDestinationAndStaleAuth(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	owner := f.base.buyer
	err := f.base.auth.service.SystemTransaction(ctx, func(tx *ent.Tx) error {
		return walletledger.Credit(ctx, tx, owner.User.ID, "fixture", uuid.NewString(), "3000", owner.User.CreatedAt)
	})
	if err != nil {
		t.Fatal(err)
	}
	input := payments.WalletWithdrawInput{RequestKey: uuid.NewString(), AmountMinor: "1000", SettingsVersion: 1, Currency: "usdtbsc", Network: "bsc", Address: "0x" + strings.Repeat("b", 40)}
	other := input
	other.Network = "eth"
	if _, err = f.store.RequestWithdrawal(ctx, owner, other); !errors.Is(err, payments.ErrInvalid) {
		t.Fatal("wrong network accepted", err)
	}
	first, err := f.store.RequestWithdrawal(ctx, owner, input)
	if err != nil {
		t.Fatal(err)
	}
	// A repeat after a lost answer returns the recorded request; an edited one
	// under the same key is refused. Neither holds money again (#848).
	if repeat, e := f.store.RequestWithdrawal(ctx, owner, input); e != nil || repeat.ID != first.ID {
		t.Fatal("repeat was not recognised", repeat, e)
	}
	edited := input
	edited.AmountMinor = "1500"
	if _, err = f.store.RequestWithdrawal(ctx, owner, edited); !errors.Is(err, payments.ErrConflict) {
		t.Fatal("edited amount reused a recorded key", err)
	}
	edited = input
	edited.Address = "0x" + strings.Repeat("c", 40)
	if _, err = f.store.RequestWithdrawal(ctx, owner, edited); !errors.Is(err, payments.ErrConflict) {
		t.Fatal("edited address reused a recorded key", err)
	}
	if once, e := f.store.Wallet(ctx, owner); e != nil || once.HeldMinor != "1000" || once.AvailableMinor != "2000" {
		t.Fatal("repeat held money again", once, e)
	}
	input.RequestKey = uuid.NewString()
	second, err := f.store.RequestWithdrawal(ctx, owner, input)
	if err != nil {
		t.Fatal(err)
	}
	for _, id := range []string{first.ID, second.ID} {
		if _, err = f.store.DecideWithdrawal(ctx, f.base.admin, id, payments.WalletDecision{}, true); err != nil {
			t.Fatal(err)
		}
	}
	proof := payments.WalletDecision{SentAt: &first.CreatedAt, State: "completed", Confirm: true, TransactionHash: "0x" + strings.Repeat("C", 64)}
	if _, err = f.store.DecideWithdrawal(ctx, f.base.admin, first.ID, proof, false); err != nil {
		t.Fatal(err)
	}
	proof.TransactionHash = strings.ToLower(proof.TransactionHash)
	if _, err = f.store.DecideWithdrawal(ctx, f.base.admin, second.ID, proof, false); !errors.Is(err, payments.ErrConflict) {
		t.Fatal("hash reused", err)
	}
	wallet, err := f.store.Wallet(ctx, owner)
	if err != nil || wallet.HeldMinor != "1000" || wallet.AvailableMinor != "1000" {
		t.Fatal("rejected proof consumed hold", wallet, err)
	}
	f.base.auth.clock.Add(601)
	input.RequestKey = uuid.NewString()
	if _, err = f.store.RequestWithdrawal(ctx, owner, input); !errors.Is(err, identity.ErrRecent) {
		t.Fatal("stale auth authorized withdrawal", err)
	}
}

func TestWalletStrandedClaimAndAlreadySentProofAfterFreeze(t *testing.T) {
	f := paymentDB(t)
	ctx := t.Context()
	_, pending := f.base.auth.staffLogin(t, "wallet-owner@example.test", identity.RoleOwner)
	_, _, owner := f.base.auth.enroll(t, pending)
	err := f.base.auth.service.SystemTransaction(ctx, func(tx *ent.Tx) error {
		return walletledger.Credit(ctx, tx, f.base.buyer.User.ID, "fixture", uuid.NewString(), "1500", f.base.buyer.User.CreatedAt)
	})
	if err != nil {
		t.Fatal(err)
	}
	input := payments.WalletWithdrawInput{RequestKey: uuid.NewString(), AmountMinor: "1000", SettingsVersion: 1, Currency: "usdtbsc", Network: "bsc", Address: "0x" + strings.Repeat("d", 40)}
	held, err := f.store.RequestWithdrawal(ctx, f.base.buyer, input)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.DecideWithdrawal(ctx, f.base.admin, held.ID, payments.WalletDecision{}, true); err != nil {
		t.Fatal(err)
	}
	takeover := payments.WalletTakeover{Reason: "Former staff and chain history checked for this transfer.", Reviewed: true}
	if _, err = f.store.TakeOverWithdrawal(ctx, owner, held.ID, takeover); !errors.Is(err, payments.ErrConflict) {
		t.Fatal("took over an active operator", err)
	}
	if err = f.base.auth.client.User.UpdateOneID(f.base.admin.User.ID).SetSuspended(true).Exec(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = f.store.TakeOverWithdrawal(ctx, owner, held.ID, takeover); err != nil {
		t.Fatal(err)
	}
	if err = f.base.auth.service.SystemTransaction(ctx, func(tx *ent.Tx) error { return walletledger.Freeze(ctx, tx, f.base.buyer.User.ID) }); err != nil {
		t.Fatal(err)
	}
	proof := payments.WalletDecision{SentAt: &held.CreatedAt, State: "completed", Confirm: true, TransactionHash: "0x" + strings.Repeat("d", 64)}
	if _, err = f.store.DecideWithdrawal(ctx, owner, held.ID, proof, false); !errors.Is(err, walletledger.ErrFrozen) {
		t.Fatal("paused wallet paid out without the owner's reason", err)
	}
	proof.Reason = "Sent before the wallet was paused."
	if _, err = f.store.DecideWithdrawal(ctx, owner, held.ID, proof, false); err != nil {
		t.Fatal("could not record already sent transfer", err)
	}
	after, err := f.store.Wallet(ctx, f.base.buyer)
	if err != nil || !after.Frozen || after.AvailableMinor != "500" || after.HeldMinor != "0" {
		t.Fatal("unexpected frozen balance", after, err)
	}
}
