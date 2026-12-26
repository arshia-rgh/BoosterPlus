//go:build integration

package integration

import (
	"context"
	"log/slog"
	"slices"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/ownernumbers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram/telegramtest"
)

// numbersBot is the owner's bot with a clock the test sets.
type numbersBot struct {
	figureSeed
	server *telegramtest.Server
	logs   *lockedLog
	clock  atomic.Int64
	read   int // how many messages the test has looked at
}

func numbersDB(t *testing.T, now time.Time) *numbersBot {
	t.Helper()
	b := &numbersBot{figureSeed: figureSeed{orderDB(t)}, server: telegramtest.New(t), logs: &lockedLog{}}
	b.clock.Store(now.UnixNano())
	executeSQL(t, b.auth.db, "DELETE FROM jobs WHERE kind='telegram.alert'") // The fixture's own sign-ups.
	telegram.Enable(true, slog.New(slog.NewJSONHandler(b.logs, nil)))
	t.Cleanup(func() { telegram.Enable(false, nil) })
	return b
}

func (b *numbersBot) start(t *testing.T) (stop func()) {
	t.Helper()
	now := func() time.Time { return time.Unix(0, b.clock.Load()) }
	bot := telegram.New(b.server.Config(), b.auth.db, func(path string) (string, error) { return "https://admin.playora.test" + path, nil }, slog.New(slog.NewJSONHandler(b.logs, nil)))
	ownernumbers.Register(bot, b.auth.db, b.auth.client, payments.New(b.auth.client, b.auth.service, nil, "", false, now), now)
	ctx, cancel := context.WithCancel(t.Context())
	done := make(chan struct{})
	go func() { defer close(done); bot.Run(ctx) }()
	stop = func() { cancel(); <-done }
	t.Cleanup(stop)
	return stop
}

// next returns the following message as plain text.
func (b *numbersBot) next(t *testing.T) (telegramtest.Sent, string) {
	t.Helper()
	waitFor(t, 20*time.Second, "a message", func() bool { return len(b.server.Sent()) > b.read })
	got := b.server.Sent()[b.read]
	b.read++
	return got, strings.NewReplacer("<b>", "", "</b>", "", "&#39;", "'").Replace(got.Text)
}

func (b *numbersBot) ask(t *testing.T, text, want string) telegramtest.Sent {
	t.Helper()
	b.server.Say(telegramtest.Owner, text)
	sent, got := b.next(t)
	if !strings.HasPrefix(got, want) {
		t.Fatalf("%s:\n%s\n\nwant:\n%s", text, got, want)
	}
	return sent
}

func (b *numbersBot) jobs(t *testing.T, state string) (n int) {
	t.Helper()
	if err := b.auth.db.QueryRowContext(t.Context(), "SELECT COUNT(*) FROM jobs WHERE kind='telegram.alert' AND state LIKE ?", state).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

// seedNumbers fills the Tehran days around a Saturday.
func (b *numbersBot) seedNumbers(t *testing.T, saturday time.Time) {
	t.Helper()
	// The fixture's own accounts are from today, which may be one of these days.
	executeSQL(t, b.auth.db, "UPDATE users SET created_at='2025-01-01'")
	thursday, friday, morning := saturday.Add(-36*time.Hour), saturday.Add(-time.Microsecond), saturday.Add(8*time.Hour)
	b.grant(t, "400", thursday)
	b.topup(t, "500000", thursday)
	old := b.order(t, order.KindAccount, order.StateCompleted, thursday)
	b.pay(t, old, "1234", "confirmed", thursday) // The credit is used first.
	b.event(t, old, "account_acknowledge", 1, friday)
	if _, err := b.auth.client.Order.UpdateOneID(old.ID).SetStateChangedAt(friday).Save(t.Context()); err != nil {
		t.Fatal(err)
	}
	b.user(t, "customer", "account", friday)
	shop := b.order(t, order.KindShop, order.StateAwaitingPayment, friday)
	b.pay(t, shop, "234567", "confirmed", friday)
	b.order(t, order.KindCustom, order.StateSubmitted, saturday)
	b.topup(t, "1050", morning)
	b.refund(t, old, "12.34", "1234", morning)
	b.ledger(t, func(tx *ent.Tx) error {
		_, err := tx.ExecContext(t.Context(), "INSERT INTO wallet_withdrawals(id,user_id,request_key,amount_minor,settings_version,currency,network,address,memo,state,created_at) VALUES (?,?,?,4500,1,'usdtbsc','bsc','synthetic','','pending',?)", uuid.NewString(), b.buyer.User.ID, uuid.NewString(), morning)
		return err
	})
}

func TestOwnerNumbersInTelegram(t *testing.T) {
	saturday := time.Date(2026, 12, 26, 0, 0, 0, 0, telegram.Tehran)
	b := numbersDB(t, saturday.Add(9*time.Hour-time.Minute))
	b.seedNumbers(t, saturday)
	stop := b.start(t)

	const foot = "\n\nDo not add top-ups and paid orders"
	const today = "Today until 08:59\n26 December, compared with yesterday until 08:59.\n\nNew customers: 0 (was 0)\nNew orders: 1 (was 0)\n   1 boosting\nPaid orders: 0 (was 0)\nTop-ups: 1 (was 0)\n   USD 10.50 (was USD 0.00)\nRefunds: 1 (was 0)\n   USD 12.34 (was USD 0.00)\n   USD 8.34 cash, USD 4.00 spending credit\nCompleted orders: 0 (was 0)" + foot
	const yesterday = "25 December, compared with 24 December.\n\nNew customers: 1 (was 0)\nNew orders: 1 (was 1)\n   1 shop\nPaid orders: 1 (was 1)\n   USD 2,345.67 (was USD 12.34)\nTop-ups: 0 (was 1)\n   USD 0.00 (was USD 5,000.00)\nRefunds: 0 (was 0)\nCompleted orders: 1 (was 0)"
	sent := b.ask(t, "/stats", today)
	if url := sent.Markup.Rows[2][0].URL; url != "https://admin.playora.test/admin/reports" {
		t.Fatal(url)
	}
	b.server.Press(telegramtest.Owner, 41, sent.Markup.Rows[0][1].Data)
	if edited, got := b.next(t); edited.Method != "editMessageText" || edited.MessageID != 41 || !strings.HasPrefix(got, "Yesterday\n"+yesterday+foot) {
		t.Fatalf("a tap on yesterday: %s %s", edited.Method, got)
	}
	b.ask(t, "/stats 7d", "Last 7 days\n20 to 26 December, compared with the 7 days before.\n\nNew customers: ")
	b.ask(t, "/todo", "Waiting for you: 2\nRequests to review: 1\nCustomer withdrawals: 1\n\nDeliveries that need you are not counted here.")
	b.ask(t, "/money", "Customers hold USD 2,664.83\n   USD 0.00 of it is held for withdrawals\nNot counted above: USD 4.00 unused spending credit. It is not money received.\n\nWithdrawals waiting\n   Customers: 1, USD 45.00, oldest 59 min\n   Boosters: 0\n\nPay waiting for your approval\n   Boosters: 0\n   Sellers: 0")
	b.ask(t, "/health", "Everything is running\nJobs waiting: 0\nFailed jobs: 0\nStuck jobs: 0\nEmails, file scans and payment checks: on time")
	b.ask(t, "/help", "Commands\n/stats: numbers for today or a longer period\n/todo: what is waiting for you now\n/money: customer wallets, withdrawals and pay\n/health: shows if everything is running\n")
	if n := b.jobs(t, "%"); n != 0 {
		t.Fatal("a summary before nine o'clock", n)
	}

	// Nine o'clock on a Saturday: both summaries, then never again for this day.
	stop()
	b.clock.Store(saturday.Add(9 * time.Hour).UnixNano())
	stop = b.start(t)
	var titles []string
	for range 2 {
		message, got := b.next(t)
		title, rest, _ := strings.Cut(got, "\n")
		titles = append(titles, title)
		if message.Markup.Rows[0][0].Data != "+stats 7d" || !strings.Contains(rest, "\n\nWaiting for you now: 2"+foot) {
			t.Fatal(got)
		}
		if strings.HasPrefix(title, "Yesterday") && !strings.HasPrefix(rest, yesterday) {
			t.Fatal(got)
		}
	}
	slices.Sort(titles)
	if strings.Join(titles, "|") != "Last week: 2 paid orders, USD 2,358.01|Yesterday: 1 paid order, USD 2,345.67" {
		t.Fatal(titles)
	}
	stop()
	b.clock.Store(saturday.Add(23 * time.Hour).UnixNano())
	stop = b.start(t)
	other := b.start(t) // A second worker, as during a release.
	b.queueSummary(t, "2026-12-01")
	if _, got := b.next(t); !strings.HasPrefix(got, "1 December: nothing new\n1 December, compared with 30 November.") {
		t.Fatal("after a restart, or a late summary:", got)
	}
	stop()
	other()
	if n := b.jobs(t, "complete"); n != 3 || b.jobs(t, "%") != 3 {
		t.Fatal("summaries", n)
	}
	b.clock.Store(saturday.Add(33 * time.Hour).UnixNano())
	b.start(t)
	if _, got := b.next(t); !strings.HasPrefix(got, "Yesterday: no paid orders\n26 December, compared with 25 December.") {
		t.Fatal(got)
	}
	if n := b.jobs(t, "%"); n != 4 {
		t.Fatal("a weekly summary on a Sunday", n)
	}

	// A question that fails says so, and logs no more than its name.
	executeSQL(t, b.auth.db, "DROP TABLE wallet_entries")
	b.server.Say(telegramtest.Owner, "/stats 30d")
	if failed, got := b.next(t); !strings.HasPrefix(got, "The numbers did not load\nTry again in a minute.\nLast try: ") || failed.Markup.Rows[0][0].Data != "stats 30d" {
		t.Fatal(got)
	}
	if logs := strings.TrimSpace(b.logs.String()); strings.Count(logs, "\n") != 0 || !strings.Contains(logs, `"telegram command failed","command":"stats"`) {
		t.Fatal(logs)
	}
}

func (b *numbersBot) queueSummary(t *testing.T, day string) {
	t.Helper()
	b.ledger(t, func(tx *ent.Tx) error { return telegram.Queue(t.Context(), tx, "summary.daily", day, nil) })
}
