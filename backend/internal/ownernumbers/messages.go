package ownernumbers

import (
	"errors"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/operations"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/payments"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/reports"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/walletledger"
)

const (
	indent = "   "
	foot   = "Do not add top-ups and paid orders: orders are paid from wallets. New orders include unpaid ones. Refunds count on the day the money went back. Days are Tehran days."
)

// amount shows exact cents: "USD 1,234.56".
func amount(currency string, minor int64) string {
	sign := ""
	if minor < 0 {
		sign, minor = "-", -minor
	}
	whole := strconv.FormatInt(minor/100, 10)
	for i := len(whole) - 3; i > 0; i -= 3 {
		whole = whole[:i] + "," + whole[i:]
	}
	return fmt.Sprintf("%s %s%s.%02d", currency, sign, whole, minor%100)
}

func usd(minor int64) string { return amount("USD", minor) }

func plural(n int, one, more string) string {
	if n == 1 {
		return "1 " + one
	}
	return strconv.Itoa(n) + " " + more
}

func statsMessage(p period, is, was reports.Figures) telegram.Message {
	m := telegram.Message{Title: p.name, Lines: append(figureLines(p, is, was), "", foot), Link: &telegram.Link{Label: "Open reports", Path: "/admin/reports"}}
	if nothing(is) {
		m.Title += ": nothing new"
		if p.open {
			m.Title = p.name + ": nothing yet"
		}
	}
	var keys []telegram.Button
	for _, c := range choices {
		if c.key == p.key {
			c.label = "• " + c.label
		}
		keys = append(keys, telegram.Button{Label: c.label, Data: "stats " + c.key})
	}
	m.Buttons = [][]telegram.Button{keys[:2], keys[2:]}
	return m
}

// summaryMessage leaves itself in the chat when a period is tapped.
func summaryMessage(p period, is, was reports.Figures, cards []operations.Card) (telegram.Message, error) {
	m := telegram.Message{Title: p.name + ": nothing new", Link: &telegram.Link{Label: "Open overview", Path: "/admin"}, Buttons: [][]telegram.Button{{{Label: "7 days", Data: "+stats 7d"}, {Label: "This month", Data: "+stats month"}}}}
	switch {
	case is.Paid.Count > 0:
		m.Title = p.name + ": " + plural(is.Paid.Count, "paid order", "paid orders") + ", " + usd(is.Paid.Total())
	case len(is.PaidForeign) > 0:
		m.Title = p.name
	case !nothing(is):
		m.Title = p.name + ": no paid orders"
	}
	_, waiting, err := waitingLines(cards)
	m.Lines = append(figureLines(p, is, was), "", "Waiting for you now: "+strconv.Itoa(waiting), "", foot)
	return m, err
}

func nothing(f reports.Figures) bool {
	return f.Customers+f.Orders()+f.Paid.Count+len(f.PaidForeign)+f.Topups.Count+f.TakenBack.Count+f.Refunds.Count+f.Completed == 0
}

func figureLines(p period, is, was reports.Figures) []string {
	count := func(label string, is, was int) string { return fmt.Sprintf("%s: %d (was %d)", label, is, was) }
	lines := []string{dates(p.from, p.to) + ", compared with " + p.before + ".", "", count("New customers", is.Customers, was.Customers), count("New orders", is.Orders(), was.Orders())}
	var kinds []string
	if is.Boosting > 0 {
		kinds = append(kinds, fmt.Sprintf("%d boosting", is.Boosting))
	}
	if is.Shop > 0 {
		kinds = append(kinds, fmt.Sprintf("%d shop", is.Shop))
	}
	if is.Accounts > 0 {
		kinds = append(kinds, plural(is.Accounts, "account", "accounts"))
	}
	if kinds != nil {
		lines = append(lines, indent+strings.Join(kinds, ", "))
	}
	sum := func(label string, is, was reports.Sum) {
		lines = append(lines, count(label, is.Count, was.Count))
		if is.Count+was.Count > 0 {
			lines = append(lines, indent+usd(is.Total())+" (was "+usd(was.Total())+")")
		}
	}
	split := func(s reports.Sum) {
		lines = append(lines, indent+usd(s.Cash)+" cash, "+usd(s.Credit)+" spending credit")
	}
	sum("Paid orders", is.Paid, was.Paid)
	if is.Paid.Credit != 0 {
		split(is.Paid)
	}
	lines = append(lines, foreignLines(is.PaidForeign, was.PaidForeign)...)
	sum("Top-ups", is.Topups, was.Topups)
	if is.TakenBack.Count > 0 {
		lines = append(lines, fmt.Sprintf("Top-ups taken back: %d, %s", is.TakenBack.Count, usd(is.TakenBack.Total())))
	}
	sum("Refunds", is.Refunds, was.Refunds)
	if is.Refunds.Credit != 0 {
		split(is.Refunds)
	}
	return append(lines, count("Completed orders", is.Completed, was.Completed))
}

// foreignLines names old orders paid in another currency, which are in no USD sum.
func foreignLines(is, was []reports.Foreign) (lines []string) {
	pairs := map[string][2]reports.Foreign{}
	var currencies []string
	for i, side := range [][]reports.Foreign{is, was} {
		for _, f := range side {
			pair, seen := pairs[f.Currency]
			if !seen {
				currencies = append(currencies, f.Currency)
			}
			pair[i] = f
			pairs[f.Currency] = pair
		}
	}
	slices.Sort(currencies)
	for _, c := range currencies {
		lines = append(lines, fmt.Sprintf("Paid in %s, not counted above: %d (was %d)", c, pairs[c][0].Count, pairs[c][1].Count), indent+amount(c, pairs[c][0].Minor)+" (was "+amount(c, pairs[c][1].Minor)+")")
	}
	return lines
}

// waitingKeys are the overview's counts that wait for a person, in the order of
// the message, unchanged so that the bot and the overview agree. Some hold rows
// that are not due yet, such as agreed pay for work in progress.
var waitingKeys = []string{"requests", "completion", "cases", "financial_exceptions", "wallet_topup_exceptions", "withdrawals_customer", "withdrawals_booster", "booster_earnings_pending", "outgoing", "intake", "terms", "support", "proposals", "reviews", "privacy"}

// waitingLines fails on a missing count, so that a renamed one is never read as none.
func waitingLines(cards []operations.Card) (lines []string, total int, err error) {
	byKey := map[string]operations.Card{}
	for _, c := range cards {
		byKey[c.Key] = c
	}
	for _, key := range waitingKeys {
		c, ok := byKey[key]
		if !ok {
			return nil, 0, errors.New("overview count missing: " + key)
		}
		if c.Count == 0 {
			continue
		}
		total += c.Count
		lines = append(lines, fmt.Sprintf("%s: %d", c.Label, c.Count))
		switch unassigned := byKey["unassigned"].Count; {
		case key == "booster_earnings_pending":
			lines = append(lines, indent+"Work or settlement review may still be open.")
		case key == "outgoing":
			lines = append(lines, indent+"Some may not be due yet.")
		case key == "support" && unassigned > 0:
			lines = append(lines, fmt.Sprintf("%s%d of them unassigned", indent, unassigned))
		}
	}
	return lines, total, nil
}

// todoMessage says what the overview does not count until card #1162 adds it.
func todoMessage(cards []operations.Card) (telegram.Message, error) {
	lines, total, err := waitingLines(cards)
	m := telegram.Message{Title: "Nothing is waiting in the overview", Link: &telegram.Link{Label: "Open overview", Path: "/admin"}}
	if total > 0 {
		m.Title = "Waiting for you: " + strconv.Itoa(total)
		m.Lines = lines
		m.Lines = append(m.Lines, "")
	}
	m.Lines = append(m.Lines, "Deliveries that need you are not counted here.")
	return m, err
}

func moneyMessage(funds payments.CustomerFunds, withdrawals []operations.WithdrawalSummary, boosters, sellers walletledger.OwnerPay, now time.Time) (telegram.Message, error) {
	m := telegram.Message{Title: "Customers hold " + usd(funds.Cash+funds.Held), Link: &telegram.Link{Label: "Open finance", Path: "/admin/finance"}, Lines: []string{
		indent + usd(funds.Held) + " of it is held for withdrawals",
		"Not counted above: " + usd(funds.Credit) + " unused spending credit. It is not money received.",
		"", "Withdrawals waiting",
	}}
	for _, side := range [][2]string{{"customer", "Customers"}, {"booster", "Boosters"}} {
		var count int
		var total int64
		oldest := now
		for _, w := range withdrawals {
			if w.Portal != side[0] || w.Count == 0 {
				continue
			}
			minor, err := walletledger.Cents(w.AmountMinor)
			if err != nil {
				return telegram.Message{}, err
			}
			count, total = count+w.Count, total+minor
			if w.OldestAt != nil && w.OldestAt.Before(oldest) {
				oldest = *w.OldestAt
			}
		}
		line := fmt.Sprintf("%s%s: %d", indent, side[1], count)
		if count > 0 {
			line += ", " + usd(total) + ", oldest " + age(now.Sub(oldest))
		}
		m.Lines = append(m.Lines, line)
	}
	pay := func(label string, p walletledger.OwnerPay) string {
		switch {
		case p.More:
			return fmt.Sprintf("%s%s: %d+", indent, label, p.Count)
		case p.Count == 0:
			return indent + label + ": 0"
		default:
			return fmt.Sprintf("%s%s: %d, %s", indent, label, p.Count, usd(p.Minor))
		}
	}
	m.Lines = append(m.Lines, "", "Pay waiting for your approval", pay("Boosters", boosters), pay("Sellers", sellers))
	return m, nil
}

// age shows a waiting time in its largest whole unit.
func age(d time.Duration) string {
	switch {
	case d < time.Minute:
		return fmt.Sprintf("%d s", d/time.Second)
	case d < time.Hour:
		return fmt.Sprintf("%d min", d/time.Minute)
	case d < 24*time.Hour:
		return fmt.Sprintf("%d h", d/time.Hour)
	default:
		return plural(int(d/(24*time.Hour)), "day", "days")
	}
}

// limits are those of the server's own monitor: above one, something is wrong.
// production/deploy/test_monitor.py compares the two.
var limits = map[string]int64{
	"jobs_failed": 0, "jobs_oldest_runnable_seconds": 120, "jobs_expired_leases": 0,
	"auth_mail_oldest_seconds": 60, "notification_mail_oldest_seconds": 300,
	"media_scan_oldest_seconds": 120, "media_purge_oldest_seconds": 7200,
	"payment_reconciliation_oldest_seconds": 300,
	"outgoing_uncertain":                    0, "outgoing_reconciliation_oldest_seconds": 300,
}

var checks = []struct {
	name   string
	rare   bool // named only when it is late
	values []string
}{
	{"emails", false, []string{"auth_mail_oldest_seconds", "notification_mail_oldest_seconds"}},
	{"file scans", false, []string{"media_scan_oldest_seconds"}},
	{"payment checks", false, []string{"payment_reconciliation_oldest_seconds"}},
	{"payout checks", true, []string{"outgoing_reconciliation_oldest_seconds"}},
	{"removal of deleted files", true, []string{"media_purge_oldest_seconds"}},
}

// healthMessage fails on a missing value: unknown must never look healthy.
func healthMessage(values map[string]int64) (telegram.Message, error) {
	var missing error
	value := func(name string) int64 {
		v, ok := values[name]
		if !ok {
			missing = errors.New("operational value missing: " + name)
		}
		return v
	}
	var wrong, fine, onTime []string
	put := func(bad bool, line string) {
		if bad {
			wrong = append(wrong, line)
		} else {
			fine = append(fine, line)
		}
	}
	seconds := func(n int64) string { return age(time.Duration(n) * time.Second) }
	if unknown := value("outgoing_uncertain"); unknown > limits["outgoing_uncertain"] {
		wrong = append(wrong, fmt.Sprintf("Payouts with an unknown result: %d. Do not send them again.", unknown), indent+"Open Refunds in the admin and look at Outgoing exceptions.")
	}
	for _, c := range checks {
		var late int64
		for _, name := range c.values {
			if v := value(name); v > limits[name] {
				late = max(late, v)
			}
		}
		if late > 0 {
			wrong = append(wrong, capital(c.name)+": "+seconds(late)+" late")
		} else if !c.rare {
			onTime = append(onTime, c.name)
		}
	}
	waiting, oldest := value("jobs_runnable"), value("jobs_oldest_runnable_seconds")
	failed, stuck := value("jobs_failed"), value("jobs_expired_leases")
	line := fmt.Sprintf("Jobs waiting: %d", waiting)
	if waiting > 0 {
		line += ", oldest " + seconds(oldest)
	}
	late := oldest > limits["jobs_oldest_runnable_seconds"]
	if late {
		line += ", late"
	}
	put(late, line)
	put(failed > limits["jobs_failed"], fmt.Sprintf("Failed jobs: %d", failed))
	put(stuck > limits["jobs_expired_leases"], fmt.Sprintf("Stuck jobs: %d", stuck))
	if n := len(onTime); n > 0 {
		names := onTime[n-1]
		if n > 1 {
			names = strings.Join(onTime[:n-1], ", ") + " and " + names
		}
		fine = append(fine, capital(names)+": on time")
	}
	m := telegram.Message{Title: "Everything is running", Lines: fine, Link: &telegram.Link{Label: "Open jobs", Path: "/admin/jobs"}}
	if wrong != nil {
		m.Title, m.Lines = "Something needs a look", wrong
		if fine != nil {
			m.Lines = append(append(m.Lines, ""), fine...)
		}
	}
	return m, missing
}

func capital(s string) string { return strings.ToUpper(s[:1]) + s[1:] }
