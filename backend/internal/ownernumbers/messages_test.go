package ownernumbers

import (
	"maps"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/operations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/reports"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

func at(value string) time.Time {
	t, err := time.ParseInLocation("2006-01-02 15:04", value, telegram.Tehran)
	if err != nil {
		panic(err)
	}
	return t
}

func TestPeriods(t *testing.T) {
	t.Parallel()
	for _, c := range []struct{ now, key, title, line, from, to, wasFrom, wasTo string }{
		{"2026-12-26 14:05", "", "Today until 14:05", "26 December, compared with yesterday until 14:05.", "2026-12-26 00:00", "2026-12-26 14:05", "2026-12-25 00:00", "2026-12-25 14:05"},
		{"2026-12-26 14:05", "yesterday", "Yesterday", "25 December, compared with 24 December.", "2026-12-25 00:00", "2026-12-26 00:00", "2026-12-24 00:00", "2026-12-25 00:00"},
		{"2026-12-26 14:05", "7d", "Last 7 days", "20 to 26 December, compared with the 7 days before.", "2026-12-20 00:00", "2026-12-26 14:05", "2026-12-13 00:00", "2026-12-19 14:05"},
		{"2026-12-26 14:05", "30d", "Last 30 days", "27 November to 26 December, compared with the 30 days before.", "2026-11-27 00:00", "2026-12-26 14:05", "2026-10-28 00:00", "2026-11-26 14:05"},
		{"2026-12-26 14:05", "month", "This month", "1 to 26 December, compared with 1 to 26 November.", "2026-12-01 00:00", "2026-12-26 14:05", "2026-11-01 00:00", "2026-11-26 14:05"},
		{"2027-01-01 08:00", "month", "This month", "1 January, compared with 1 December.", "2027-01-01 00:00", "2027-01-01 08:00", "2026-12-01 00:00", "2026-12-01 08:00"},
		{"2027-03-31 14:05", "month", "This month", "1 to 31 March, compared with 1 to 28 February.", "2027-03-01 00:00", "2027-03-31 14:05", "2027-02-01 00:00", "2027-03-01 00:00"},
	} {
		p := choose(c.key, at(c.now).UTC())
		if line := figureLines(p, reports.Figures{}, reports.Figures{})[0]; p.name != c.title || line != c.line {
			t.Errorf("%s %s: %q, %q", c.now, c.key, p.name, line)
		}
		for i, pair := range [][2]time.Time{{p.from, at(c.from)}, {p.to, at(c.to)}, {p.was[0], at(c.wasFrom)}, {p.was[1], at(c.wasTo)}} {
			if !pair[0].Equal(pair[1]) {
				t.Errorf("%s %s: bound %d is %s, want %s", c.now, c.key, i, pair[0], pair[1])
			}
		}
	}
	for _, c := range choices {
		if p := choose(c.key, at("2027-01-01 00:00")); !p.from.Before(p.to) || !p.was[0].Before(p.was[1]) {
			t.Errorf("%s at midnight has no length: %+v", c.key, p)
		}
	}
	if w := wholeWeek(at("2026-12-25 00:00")); dates(w.from, w.to) != "19 to 25 December" || !w.to.Equal(at("2026-12-26 00:00")) || !w.was[0].Equal(at("2026-12-12 00:00")) || !w.was[1].Equal(w.from) {
		t.Errorf("week: %+v", w)
	}
}

var (
	drawnIs  = reports.Figures{Customers: 4, Boosting: 3, Shop: 5, Accounts: 1, Paid: reports.Sum{Count: 6, Cash: 20000, Credit: 2222}, Topups: reports.Sum{Count: 5, Cash: 33333}, Refunds: reports.Sum{Count: 1, Cash: 1234}, Completed: 4}
	drawnWas = reports.Figures{Customers: 6, Shop: 7, Paid: reports.Sum{Count: 5, Cash: 11111}, Topups: reports.Sum{Count: 3, Cash: 12345}, Completed: 4}
)

const drawnFigures = `
New customers: 4 (was 6)
New orders: 9 (was 7)
   3 boosting, 5 shop, 1 account
Paid orders: 6 (was 5)
   USD 222.22 (was USD 111.11)
   USD 200.00 cash, USD 22.22 spending credit
Top-ups: 5 (was 3)
   USD 333.33 (was USD 123.45)
Refunds: 1 (was 0)
   USD 12.34 (was USD 0.00)
Completed orders: 4 (was 4)
`

func text(m telegram.Message) string {
	return strings.Join(append([]string{m.Title}, m.Lines...), "\n")
}

func same(t *testing.T, name string, m telegram.Message, want string) {
	t.Helper()
	if got := text(m); got != want {
		t.Errorf("%s:\n%s\n\nwant:\n%s", name, got, want)
	}
}

// The approved texts, whole: a changed word must be a decision.
func TestApprovedStats(t *testing.T) {
	t.Parallel()
	now := at("2026-12-26 14:05")
	m := statsMessage(choose("today", now), drawnIs, drawnWas)
	same(t, "stats", m, "Today until 14:05\n26 December, compared with yesterday until 14:05.\n"+drawnFigures+"\n"+foot)
	if len(m.Buttons) != 2 || m.Buttons[0][0] != (telegram.Button{Label: "• Today", Data: "stats today"}) || m.Buttons[1][2] != (telegram.Button{Label: "This month", Data: "stats month"}) || m.Link.Path != "/admin/reports" {
		t.Errorf("buttons: %+v", m.Buttons)
	}
	was := reports.Figures{Customers: 2, Shop: 1, Paid: reports.Sum{Count: 1, Cash: 987}, Topups: reports.Sum{Count: 1, Cash: 1234}}
	same(t, "empty", statsMessage(choose("", at("2026-12-26 09:10")), reports.Figures{}, was), "Today until 09:10: nothing yet\n26 December, compared with yesterday until 09:10.\n\nNew customers: 0 (was 2)\nNew orders: 0 (was 1)\nPaid orders: 0 (was 1)\n   USD 0.00 (was USD 9.87)\nTop-ups: 0 (was 1)\n   USD 0.00 (was USD 12.34)\nRefunds: 0 (was 0)\nCompleted orders: 0 (was 0)\n\n"+foot)
	if got := statsMessage(choose("yesterday", now), reports.Figures{}, was).Title; got != "Yesterday: nothing new" {
		t.Error(got)
	}
	rare := reports.Figures{Accounts: 2, Paid: reports.Sum{Count: 1, Credit: 123456}, PaidForeign: []reports.Foreign{{Currency: "EUR", Count: 1, Minor: 1234}}, TakenBack: reports.Sum{Count: 1, Cash: 2000}, Refunds: reports.Sum{Count: 1, Cash: 1000, Credit: 234}}
	same(t, "rare lines", statsMessage(choose("yesterday", now), rare, reports.Figures{PaidForeign: []reports.Foreign{{Currency: "GBP", Count: 1, Minor: 5}}}), `Yesterday
25 December, compared with 24 December.

New customers: 0 (was 0)
New orders: 2 (was 0)
   2 accounts
Paid orders: 1 (was 0)
   USD 1,234.56 (was USD 0.00)
   USD 0.00 cash, USD 1,234.56 spending credit
Paid in EUR, not counted above: 1 (was 0)
   EUR 12.34 (was EUR 0.00)
Paid in GBP, not counted above: 0 (was 1)
   GBP 0.00 (was GBP 0.05)
Top-ups: 0 (was 0)
Top-ups taken back: 1, USD 20.00
Refunds: 1 (was 0)
   USD 12.34 (was USD 0.00)
   USD 10.00 cash, USD 2.34 spending credit
Completed orders: 0 (was 0)

`+foot)
}

func cards(counts map[string]int) (out []operations.Card) {
	labels := map[string]string{"requests": "Requests to review", "completion": "Completion reviews", "deliveries": "Shop deliveries needing attention", "financial_exceptions": "Payments requiring review", "withdrawals_customer": "Customer withdrawals", "withdrawals_booster": "Booster withdrawals", "intake": "Account submissions to review", "support": "Unresolved support conversations"}
	for _, key := range append(slices.Clone(waitingKeys), "unassigned", "customer") {
		out = append(out, operations.Card{Key: key, Label: labels[key], Count: counts[key]})
	}
	return out
}

func TestApprovedSummariesAndTodo(t *testing.T) {
	t.Parallel()
	waiting := cards(map[string]int{"requests": 1, "completion": 1, "deliveries": 2, "financial_exceptions": 1, "withdrawals_customer": 1, "withdrawals_booster": 2, "intake": 1, "support": 1, "unassigned": 1, "customer": 50})
	must := func(m telegram.Message, err error) telegram.Message {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
		return m
	}
	same(t, "todo", must(todoMessage(waiting)), "Waiting for you: 10\nRequests to review: 1\nCompletion reviews: 1\nShop deliveries needing attention: 2\nPayments requiring review: 1\nCustomer withdrawals: 1\nBooster withdrawals: 2\nAccount submissions to review: 1\nUnresolved support conversations: 1\n   1 of them unassigned")
	same(t, "nothing to do", must(todoMessage(cards(nil))), "Nothing is waiting in the overview")
	early := must(todoMessage(cards(map[string]int{"booster_earnings_pending": 2, "outgoing": 1})))
	if strings.Join(early.Lines, "|") != ": 2|   Work or settlement review may still be open.|: 1|   Some may not be due yet." {
		t.Errorf("counts that hold more than what is due: %q", early.Lines)
	}
	if _, err := todoMessage(waiting[1:]); err == nil {
		t.Error("a missing count was read as none")
	}
	yesterday, week := wholeDay(at("2026-12-25 00:00")), wholeWeek(at("2026-12-25 00:00"))
	same(t, "daily", must(summaryMessage(yesterday, drawnIs, drawnWas, waiting)), "Yesterday: 6 paid orders, USD 222.22\n25 December, compared with 24 December.\n"+drawnFigures+"\nWaiting for you now: 10\n\n"+foot)
	for want, f := range map[string]reports.Figures{
		"Last week: 40 paid orders, USD 1,234.56": {Paid: reports.Sum{Count: 40, Cash: 123456}},
		"Last week: 1 paid order, USD 0.05":       {Paid: reports.Sum{Count: 1, Cash: 5}},
		"Last week: no paid orders":               {Customers: 1},
		"Last week: nothing new":                  {},
		"Last week":                               {PaidForeign: []reports.Foreign{{Currency: "EUR", Count: 1, Minor: 5}}},
	} {
		m := must(summaryMessage(week, f, reports.Figures{}, waiting))
		if m.Title != want || m.Lines[0] != "19 to 25 December, compared with the week before." {
			t.Errorf("weekly: %q %q, want %q", m.Title, m.Lines[0], want)
		}
	}
}

func TestApprovedMoney(t *testing.T) {
	t.Parallel()
	now := at("2026-12-26 14:05")
	ago := func(d time.Duration) *time.Time { v := now.Add(-d); return &v }
	withdrawals := []operations.WithdrawalSummary{
		{Portal: "customer", State: "pending", Count: 1, AmountMinor: "4500", OldestAt: ago(3*time.Hour + 59*time.Minute)},
		{Portal: "customer", State: "processing", AmountMinor: "0"},
		{Portal: "booster", State: "pending", Count: 1, AmountMinor: "1000", OldestAt: ago(time.Minute)},
		{Portal: "booster", State: "processing", Count: 1, AmountMinor: "5789", OldestAt: ago(25 * time.Hour)},
	}
	m, err := moneyMessage(payments.CustomerFunds{Cash: 118956, Held: 4500, Credit: 9012}, withdrawals, walletledger.OwnerPay{Count: 2, Minor: 5678}, walletledger.OwnerPay{Count: 1, Minor: 3456}, now)
	if err != nil {
		t.Fatal(err)
	}
	same(t, "money", m, "Customers hold USD 1,234.56\n   USD 45.00 of it is held for withdrawals\nNot counted above: USD 90.12 unused spending credit. It is not money received.\n\nWithdrawals waiting\n   Customers: 1, USD 45.00, oldest 3 h\n   Boosters: 2, USD 67.89, oldest 1 day\n\nPay waiting for your approval\n   Boosters: 2, USD 56.78\n   Sellers: 1, USD 34.56")
	m, err = moneyMessage(payments.CustomerFunds{}, nil, walletledger.OwnerPay{Count: 50, Minor: 999, More: true}, walletledger.OwnerPay{}, now)
	if err != nil || strings.Join(m.Lines[4:], "|") != "   Customers: 0|   Boosters: 0||Pay waiting for your approval|   Boosters: 50+|   Sellers: 0" {
		t.Errorf("empty and many: %q %v", m.Lines, err)
	}
}

func TestApprovedHealth(t *testing.T) {
	t.Parallel()
	good := map[string]int64{"jobs_failed": 0, "jobs_runnable": 3, "jobs_oldest_runnable_seconds": 12, "jobs_expired_leases": 0, "auth_mail_oldest_seconds": 60, "notification_mail_oldest_seconds": 300, "media_scan_oldest_seconds": 120, "media_purge_oldest_seconds": 7200, "payment_reconciliation_oldest_seconds": 300, "outgoing_uncertain": 0, "outgoing_reconciliation_oldest_seconds": 300}
	show := func(change map[string]int64, want string) {
		t.Helper()
		values := maps.Clone(good)
		maps.Copy(values, change)
		m, err := healthMessage(values)
		if err != nil {
			t.Fatal(err)
		}
		same(t, "health", m, want)
		link := telegram.Link{Label: "Open jobs", Path: "/admin/jobs"}
		if strings.Contains(want, "Payouts with an unknown result") {
			link = telegram.Link{Label: "Open refunds", Path: "/admin/finance/cases"}
		}
		if *m.Link != link {
			t.Errorf("health opens %+v, want %+v", *m.Link, link)
		}
	}
	show(nil, "Everything is running\nJobs waiting: 3, oldest 12 s\nFailed jobs: 0\nStuck jobs: 0\nEmails, file scans and payment checks: on time")
	show(map[string]int64{"notification_mail_oldest_seconds": 500, "jobs_failed": 2}, "Something needs a look\nEmails: 8 min late\nFailed jobs: 2\n\nJobs waiting: 3, oldest 12 s\nStuck jobs: 0\nFile scans and payment checks: on time")
	show(map[string]int64{"auth_mail_oldest_seconds": 61, "media_scan_oldest_seconds": 121, "payment_reconciliation_oldest_seconds": 7200, "jobs_failed": 1, "jobs_expired_leases": 1, "jobs_oldest_runnable_seconds": 121}, "Something needs a look\nEmails: 1 min late\nFile scans: 2 min late\nPayment checks: 2 h late\nJobs waiting: 3, oldest 2 min, late\nFailed jobs: 1\nStuck jobs: 1")
	show(map[string]int64{"jobs_runnable": 0, "jobs_oldest_runnable_seconds": 0, "media_scan_oldest_seconds": 121, "payment_reconciliation_oldest_seconds": 301}, "Something needs a look\nFile scans: 2 min late\nPayment checks: 5 min late\n\nJobs waiting: 0\nFailed jobs: 0\nStuck jobs: 0\nEmails: on time")
	show(map[string]int64{"outgoing_uncertain": 1, "outgoing_reconciliation_oldest_seconds": 301, "media_purge_oldest_seconds": 10800}, "Something needs a look\nPayouts with an unknown result: 1. Do not send them again.\n   Open Refunds in the admin and look at Outgoing exceptions.\nPayout checks: 5 min late\nRemoval of deleted files: 3 h late\n\nJobs waiting: 3, oldest 12 s\nFailed jobs: 0\nStuck jobs: 0\nEmails, file scans and payment checks: on time")
	for name, limit := range limits {
		values := maps.Clone(good)
		values[name] = limit + 1
		if m, err := healthMessage(values); err != nil || m.Title != "Something needs a look" {
			t.Errorf("%s above its limit: %q %v", name, m.Title, err)
		}
		delete(values, name)
		if _, err := healthMessage(values); err == nil {
			t.Errorf("%s is missing and looked healthy", name)
		}
	}
}
