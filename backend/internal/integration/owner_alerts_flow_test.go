//go:build integration

package integration

import (
	"context"
	"log/slog"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/conversations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownerevents"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownernumbers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram/telegramtest"
)

func TestOwnerAlertForWaitingChat(t *testing.T) {
	f := orderDB(t)
	ctx, alerts, store := t.Context(), f.auth.alerts, supportStore(f)
	say := func(thread string, staff bool, visibility string) {
		t.Helper()
		who := f.buyer
		if staff {
			who = f.admin
		}
		if _, err := store.Send(ctx, who, thread, staff, conversations.SendInput{RequestKey: uuid.NewString(), Body: "PlayerName99 needs an answer", Visibility: visibility}); err != nil {
			t.Fatal(err)
		}
	}
	open := func() string {
		t.Helper()
		thread, err := store.Create(ctx, f.buyer, false, conversations.CreateInput{RequestKey: uuid.NewString(), Kind: "presales", Subject: "Questions before ordering"})
		if err != nil {
			t.Fatal(err)
		}
		return thread.ID
	}
	// What already waits at the first check, with the bot just turned on, stays silent.
	old := open()
	say(old, false, "public")
	for range 2 {
		if err := alerts.check(ctx); err != nil {
			t.Fatal(err)
		}
	}
	if list := alerts.messages(ctx, t)["chat"]; len(list) != 0 || len(alerts.keys(ctx, t, "chat")) != 1 {
		t.Fatalf("an old chat was reported: %+v", list)
	}
	thread := open()
	say(thread, false, "public")
	alerts.ahead = 14 * time.Minute
	alerts.waiting(t, "chat", 0)
	alerts.ahead = 15 * time.Minute
	// A payment must never wait for the check, nor the check for a payment.
	tx, err := f.auth.client.Tx(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = tx.ExecContext(ctx, "UPDATE auth_controls SET version=version+1 WHERE id=1"); err != nil {
		t.Fatal(err)
	}
	alerts.started(ctx, t)
	short, cancel := context.WithTimeout(ctx, 5*time.Second)
	defer cancel()
	if err = alerts.check(short); err != nil {
		t.Fatal("the check waits for the lock of a payment", err)
	}
	if err = tx.Rollback(); err != nil {
		t.Fatal(err)
	}
	got := alerts.waiting(t, "chat", 1)[0]
	if got.Title != "Needs you: chat waiting for 15 min" || strings.Join(got.Lines, "|") != "Support chat|2 chats are waiting, including this one.|Chat "+thread[:8] || got.Link.Path != "/admin/support/"+thread {
		t.Fatalf("%+v", got)
	}
	// More messages and a staff note are the same wait; an answer ends it.
	say(thread, false, "public")
	say(thread, true, "internal")
	alerts.waiting(t, "chat", 1)
	say(thread, true, "public")
	alerts.waiting(t, "chat", 0)
	say(thread, false, "public")
	alerts.waiting(t, "chat", 1)
	// A worker that was away for a day does not report what happened meanwhile.
	third := open()
	say(third, false, "public")
	for _, part := range waitingParts {
		if err = alerts.bot.SetSetting(ctx, "business.checked."+part, alerts.clock().Add(-25*time.Hour).UTC().Format(time.RFC3339)); err != nil {
			t.Fatal(err)
		}
	}
	if err = alerts.check(ctx); err != nil {
		t.Fatal(err)
	}
	alerts.waiting(t, "chat", 1)
}

func TestOwnerAlertForDeliveryProblems(t *testing.T) {
	f := paymentDB(t)
	ctx, alerts := t.Context(), f.base.auth.alerts
	worker, provider, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
	payPurchase(t, f, id)
	provider.createErr = suppliers.ErrAmbiguous
	if err := worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	alerts.ahead = 4 * time.Minute
	alerts.waiting(t, "delivery", 0)
	f.needStaff(t)
	alerts.ahead = 6 * time.Minute
	f.needStaff(t, id)
	got := alerts.waiting(t, "delivery", 1)[0]
	if got.Title != "Needs you: delivery unclear, USD 12.34" || got.Lines[0] != "Do not deliver by hand yet. The supplier may still deliver." || got.Link.Path != "/admin/orders/"+id+"?section=fulfillment" {
		t.Fatalf("%+v", got)
	}
	// Reported once: being late as well is no second alert.
	alerts.ahead = 10 * 24 * time.Hour
	alerts.waiting(t, "delivery_late", 0)
	f.needStaff(t, id) // Counted once, also after it was reported.
	// The supplier's refusal asks for the opposite, so it is told too.
	provider.result.Status, provider.result.Reason = "failed", "PRODUCT_ALREADY_BOUGHT"
	provider.rows = []suppliers.Order{provider.result}
	if err := worker.Reconcile(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	if got = alerts.waiting(t, "delivery", 2)[1]; got.Title != "Needs you: delivery failed, USD 12.34" || strings.Join(got.Lines[:1], "|") != "Check with the supplier before you deliver by hand." || got.Lines[2] != "The supplier did not complete the order." {
		t.Fatalf("%+v", got)
	}
	// Once staff deliver it themselves, a late alert must not call a second person.
	now := alerts.clock()
	if _, err := f.base.auth.client.ShopDelivery.Create().SetOrderID(id).SetAssignedID(f.base.admin.User.ID).SetState("processing").SetNote("Taken over").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx); err != nil {
		t.Fatal(err)
	}
	alerts.waiting(t, "delivery", 0)
	f.needStaff(t, id) // Late, although nobody is told twice.
	alerts.ahead = 6 * time.Minute
	f.needStaff(t)
	if listed := f.attention(t, "attention"); !slices.Equal(listed, []string{id}) {
		t.Fatal("work that staff took over left the list", listed)
	}
}

// The whole payment went back, so the owner must see both credits it caused.
func TestOwnerAlertForRefundOfOverpaidTopup(t *testing.T) {
	f := paymentDB(t)
	top := f.topup(t, publishWalletPolicy(t, f), "1")
	paid := topupMoney(top, "1", "700", "finished", "25")
	if r := f.reconcile(t, paid); r.Issue != "overpaid" {
		t.Fatal(r.Issue)
	}
	alerts := f.base.auth.alerts
	if got := alerts.messages(t.Context(), t)["payment_review"]; len(got) != 1 || got[0].Lines[0] != "More money arrived than the USD 20.00 asked for." {
		t.Fatalf("%+v", got)
	}
	if _, err := f.credit(t, top, f.deposit(t, top).Payments[0]); err != nil {
		t.Fatal(err)
	}
	if got := alerts.messages(t.Context(), t); len(got["payment_review"]) != 0 || len(got["topup"]) != 2 {
		t.Fatalf("%+v", got)
	}
	paid.Status = "refunded"
	f.reconcile(t, paid)
	got := alerts.messages(t.Context(), t)["topup_refund"]
	if len(got) != 1 || got[0].Title != "Needs you: top-up refunded, USD 25.00" || got[0].Link.Path != "/admin/finance?view=deposits&topup="+top {
		t.Fatalf("%+v", got)
	}
	for _, refund := range f.staffWallet(t).Refunds {
		if _, err := f.takeBack(t, refund); err != nil {
			t.Fatal(err)
		}
	}
	if got = alerts.messages(t.Context(), t)["topup_refund"]; len(got) != 0 {
		t.Fatalf("reported after staff took it back: %+v", got)
	}
}

func TestOwnerAlertForMoneyOfFailedPayment(t *testing.T) {
	f := paymentDB(t)
	top := f.topup(t, publishWalletPolicy(t, f), "1")
	for i, step := range []struct{ status, want string }{
		{"failed", "Money arrived, but the payment provider says the payment failed or was cancelled."},
		{"expired", "The money came after the time ran out."},
	} {
		f.reconcile(t, topupMoney(top, "1", strconv.Itoa(800+i), step.status, "20"))
		got := f.base.auth.alerts.messages(t.Context(), t)["payment_review"]
		if len(got) != i+1 || got[i].Title != "Needs you: payment review, USD 20.00" || got[i].Lines[0] != step.want {
			t.Fatalf("%s: %+v", step.status, got)
		}
	}
	f.reconcile(t, topupMoney(uuid.NewString(), "9", "850", "refunded", "20"))
	got := f.base.auth.alerts.messages(t.Context(), t)["topup_refund"]
	if len(got) != 1 || got[0].Title != "Payment refunded, never credited" || got[0].Lines[1] != "The payment belongs to no top-up." || got[0].Link.Path != "/admin/finance?view=deposits" {
		t.Fatalf("%+v", got)
	}
}

// The supplier has the order, so one failed status check is no reason to alarm,
// and the order is still reported when it is late.
func TestOwnerAlertAfterFailedStatusCheck(t *testing.T) {
	f := paymentDB(t)
	ctx, alerts := t.Context(), f.base.auth.alerts
	worker, _, purchase, id := purchaseFixture(t, f)
	payPurchase(t, f, id)
	if err := worker.Dispatch(ctx, purchase.ID); err != nil {
		t.Fatal(err)
	}
	row, err := f.base.auth.client.SupplierPurchase.Get(ctx, purchase.ID)
	if err != nil || row.ProviderID == nil || row.State != "pending" {
		t.Fatal("the supplier did not accept the order", err)
	}
	if err = row.Update().SetState("unresolved").SetIssue("status_unavailable").Exec(ctx); err != nil {
		t.Fatal(err)
	}
	alerts.ahead = 10 * 24 * time.Hour
	alerts.waiting(t, "delivery", 0)
	alerts.waiting(t, "delivery_late", 1)
	f.needStaff(t, id)
	// Staff who took it over and left it are late too; a delivered one is not.
	now := alerts.clock()
	work, err := f.base.auth.client.ShopDelivery.Create().SetOrderID(id).SetAssignedID(f.base.admin.User.ID).SetState("processing").SetNote("Taken over").SetCreatedAt(now).SetUpdatedAt(now).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	alerts.waiting(t, "delivery_late", 1)
	f.needStaff(t, id)
	if err = work.Update().SetState("submitted").Exec(ctx); err != nil {
		t.Fatal(err)
	}
	alerts.waiting(t, "delivery_late", 0)
	f.needStaff(t)
}

func TestOwnerAlertForClosedCase(t *testing.T) {
	f := paymentDB(t)
	detail, _, _ := shopPaymentOrder(t, f)
	payWalletOrderFixture(t, f, detail.Order.ID, detail.Contract.ID)
	record, err := f.store.OpenCase(t.Context(), f.base.buyer, detail.Order.ID, false, payments.CaseInput{RequestKey: uuid.NewString(), Kind: "cancellation", Note: "Please review this synthetic cancellation."})
	if err != nil {
		t.Fatal(err)
	}
	alerts := f.base.auth.alerts
	if got := alerts.messages(t.Context(), t)["case"]; len(got) != 1 || got[0].Title != "Needs you: cancellation request, USD 12.34" {
		t.Fatalf("%+v", got)
	}
	if err = f.base.auth.client.ServiceCase.UpdateOneID(record.ID).ClearActiveOrderID().Exec(t.Context()); err != nil {
		t.Fatal(err)
	}
	if got := alerts.messages(t.Context(), t)["case"]; len(got) != 0 {
		t.Fatalf("reported after it was closed: %+v", got)
	}
}

func TestOwnerAlertForLateDelivery(t *testing.T) {
	for name, hours := range map[string]int{"instant": 0, "2 hours": 2} {
		t.Run(name, func(t *testing.T) {
			f := paymentDB(t)
			ctx, alerts := t.Context(), f.base.auth.alerts
			worker, _, purchase, id := purchaseFixtureConnection(t, f, suppliers.NexusSandbox)
			if _, err := f.base.auth.client.ExecContext(ctx, "UPDATE order_contracts SET data=JSON_SET(data,'$.delivery_max_hours',?) WHERE order_id=?", hours, id); err != nil {
				t.Fatal(err)
			}
			payPurchase(t, f, id)
			if err := worker.Dispatch(ctx, purchase.ID); err != nil {
				t.Fatal(err)
			}
			due := max(30*time.Minute, time.Duration(hours)*time.Hour)
			alerts.ahead = due - time.Minute
			alerts.waiting(t, "delivery_late", 0)
			f.needStaff(t)
			alerts.ahead = due + time.Minute
			f.needStaff(t, id)
			got := alerts.waiting(t, "delivery_late", 1)[0]
			title := "Needs you: delivery is 1 min late"
			if hours == 0 {
				title = "Needs you: delivery is 31 min late" // Since it was paid.
			}
			if got.Title != title || got.Lines[0] != "Check with the supplier before you deliver by hand." || !strings.HasPrefix(got.Lines[2], "Paid ") {
				t.Fatalf("%+v", got)
			}
		})
	}
}

// A staff member's own customer account must never look like a customer.
func TestOwnerAlertMarksStaffTest(t *testing.T) {
	f := orderDB(t)
	f.auth.clock.Add(3600) // Past the limit of sign-in codes for one address.
	_, own := f.auth.login(t, f.admin.User.Email)
	list := f.auth.alerts.messages(t.Context(), t)["customer"]
	if len(list) != 3 {
		t.Fatalf("%+v", list)
	}
	for _, m := range list {
		if staff := strings.HasSuffix(m.Link.Path, own.User.ID); staff != strings.HasPrefix(m.Title, "Staff test. New customer: ") {
			t.Errorf("%+v", m)
		}
	}
}

// The event's own transaction decides: rolled back, nothing is stored.
func TestOwnerAlertFollowsItsTransaction(t *testing.T) {
	f := orderDB(t)
	ctx, long := t.Context(), uuid.NewString()
	skipped := telegram.Skipped()
	events := map[string]func(tx *ent.Tx) error{
		"topup": func(tx *ent.Tx) error { return ownerevents.ToppedUpByStaff(ctx, tx, long, long) },
		"payment_review": func(tx *ent.Tx) error {
			return ownerevents.PaymentReview(ctx, tx, long, long, "invoice_terms_mismatch")
		},
		"topup_refund": func(tx *ent.Tx) error { return ownerevents.PaymentRefunded(ctx, tx, long, long) },
		"submission":   func(tx *ent.Tx) error { return ownerevents.AccountSubmitted(ctx, tx, long, 1<<31-1, true) },
	}
	for kind, queue := range events {
		for _, commit := range []bool{false, true, true} {
			tx, err := f.auth.client.Tx(ctx)
			if err != nil {
				t.Fatal(err)
			}
			before := len(f.auth.alerts.keys(ctx, t, kind))
			if err = queue(tx); err != nil {
				t.Fatal(err)
			}
			if !commit {
				if err = tx.Rollback(); err != nil {
					t.Fatal(err)
				}
			} else if err = tx.Commit(); err != nil {
				t.Fatal(err)
			}
			if after := len(f.auth.alerts.keys(ctx, t, kind)); !commit && after != before || commit && after != 1 {
				t.Fatal(kind, commit, before, after)
			}
		}
	}
	if telegram.Skipped() != skipped {
		t.Fatal("the longest ids are refused")
	}
	executeSQL(t, f.auth.db, "DELETE FROM jobs WHERE kind='telegram.alert' AND payload LIKE '%"+long+"%'")
}

func TestOwnerAlertSwitches(t *testing.T) {
	f := orderDB(t)
	server := telegramtest.New(t)
	bot := telegram.New(server.Config(), f.auth.db, func(path string) (string, error) { return "https://admin.playora.test" + path, nil }, slog.New(slog.DiscardHandler))
	f.auth.alerts.register(bot)
	// In the worker's order, before nine o'clock: no summary is due.
	early := func() time.Time { return time.Date(2026, 12, 26, 8, 0, 0, 0, telegram.Tehran) }
	ownernumbers.Register(bot, f.auth.db, f.auth.client, payments.New(f.auth.client, f.auth.service, nil, "", false, early), early)
	bot.Switches()
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan struct{})
	go func() { defer close(done); bot.Run(ctx) }()
	defer func() { cancel(); <-done }()
	next := func(want string) telegramtest.Sent {
		t.Helper()
		var found telegramtest.Sent
		waitFor(t, 15*time.Second, want, func() bool {
			for _, m := range server.Sent() {
				if strings.HasPrefix(m.Text, want) {
					found = m
				}
			}
			return found.Text != ""
		})
		return found
	}
	next("<b>New customer: 2 today</b>")
	server.Say(telegramtest.Owner, "/alerts")
	all := next("<b>All 17 alerts are on</b>")
	const rest = "Each button shows the state now. Tap to change it.\n“Problem” alerts always come and have no button."
	if all.Text != "<b>All 17 alerts are on</b>\n"+rest || len(all.Markup.Rows) != 9 || all.Markup.Rows[0][0].Text != "On · Top-ups" || all.Markup.Rows[7][0].Text != "On · Chats waiting" || all.Markup.Rows[8][0].Text != "On · Weekly summary" {
		t.Fatal(all.Text, all.Markup)
	}
	server.Press(telegramtest.Owner, 9, all.Markup.Rows[1][0].Data)
	off := next("<b>16 of 17 alerts are on</b>")
	if off.Text != "<b>16 of 17 alerts are on</b>\nOff now: New orders.\n\n"+rest || off.Method != "editMessageText" || off.MessageID != 9 || off.Markup.Rows[1][0].Text != "Off · New orders" {
		t.Fatal(off.Text, off.Markup)
	}
	f.create(t, "package")
	waitFor(t, 15*time.Second, "the order's alert to be dropped", func() bool {
		var n int
		return f.auth.db.QueryRowContext(ctx, "SELECT COUNT(*) FROM jobs WHERE idempotency_key LIKE 'tg:order:%' AND state='complete'").Scan(&n) == nil && n == 1
	})
	for _, m := range server.Sent() {
		if strings.Contains(m.Text, "New order") && !strings.Contains(m.Text, "Off now") {
			t.Fatal("an alert that is off was sent", m.Text)
		}
	}
	server.Say(telegramtest.Owner, "/mute 1h")
	next("<b>Alerts are muted until ")
	server.Press(telegramtest.Owner, 10, "switch quote off")
	waitFor(t, 15*time.Second, "the muted list", func() bool {
		return strings.Contains(server.Sent()[len(server.Sent())-1].Text, "</b>\n15 of 17 are on after that. /unmute ends it now.\nOff now: New orders, Quote requests.\n\n"+rest)
	})
	server.Say(telegramtest.Owner, "/unmute")
	next("<b>Unmuted: 15 of 17 alerts are on</b>")
	server.Press(telegramtest.Owner, 11, off.Markup.Rows[1][0].Data)
	next("<b>16 of 17 alerts are on</b>\nOff now: Quote requests.")
	f.create(t, "package")
	next("<b>New order, not paid: USD 12.34</b>")
	executeSQL(t, f.auth.db, "RENAME TABLE telegram_settings TO telegram_settings_away")
	server.Press(telegramtest.Owner, 12, "switch topup off")
	next("<b>The alert was not changed</b>\nTry again in a minute. /alerts shows which ones are on.\nLast try: ")
	executeSQL(t, f.auth.db, "RENAME TABLE telegram_settings_away TO telegram_settings")
}
