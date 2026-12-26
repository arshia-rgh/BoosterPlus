package ownernumbers

import (
	"fmt"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/telegram"
)

// period is a time range in Tehran days and the one it is compared with.
type period struct {
	key, name string // key is the argument of /stats
	from, to  time.Time
	was       [2]time.Time
	before    string // what the second line says it is compared with
	open      bool   // not over yet; compared up to the same time
}

var choices = []struct{ key, label string }{{"today", "Today"}, {"yesterday", "Yesterday"}, {"7d", "7 days"}, {"30d", "30 days"}, {"month", "This month"}}

func day(at time.Time) time.Time {
	at = at.In(telegram.Tehran)
	return time.Date(at.Year(), at.Month(), at.Day(), 0, 0, 0, 0, telegram.Tehran)
}

// choose reads the argument of /stats; anything unknown is today.
func choose(key string, now time.Time) period {
	now = now.In(telegram.Tehran)
	today := day(now)
	if !now.After(today) {
		now = today.Add(time.Microsecond) // A period needs a length.
	}
	last := func(name string, days int) period {
		return period{key: key, name: name, from: today.AddDate(0, 0, 1-days), to: now, was: [2]time.Time{today.AddDate(0, 0, 1-2*days), now.AddDate(0, 0, -days)}, before: fmt.Sprintf("the %d days before", days), open: true}
	}
	switch key {
	case "yesterday":
		return wholeDay(today.AddDate(0, 0, -1))
	case "7d":
		return last("Last 7 days", 7)
	case "30d":
		return last("Last 30 days", 30)
	case "month":
		from := today.AddDate(0, 0, 1-today.Day())
		earlier := from.AddDate(0, -1, 0)
		until := earlier.AddDate(0, 0, today.Day()-1).Add(now.Sub(today))
		if until.After(from) {
			until = from // The month before is shorter.
		}
		return period{key: key, name: "This month", from: from, to: now, was: [2]time.Time{earlier, until}, before: dates(earlier, until), open: true}
	default:
		until := now.Format("15:04")
		return period{key: "today", name: "Today until " + until, from: today, to: now, was: [2]time.Time{today.AddDate(0, 0, -1), now.AddDate(0, 0, -1)}, before: "yesterday until " + until, open: true}
	}
}

func wholeDay(from time.Time) period {
	earlier := from.AddDate(0, 0, -1)
	return period{key: "yesterday", name: "Yesterday", from: from, to: from.AddDate(0, 0, 1), was: [2]time.Time{earlier, from}, before: dates(earlier, from)}
}

func wholeWeek(last time.Time) period {
	from := last.AddDate(0, 0, -6)
	return period{name: "Last week", from: from, to: last.AddDate(0, 0, 1), was: [2]time.Time{from.AddDate(0, 0, -7), from}, before: "the week before"}
}

// dates names the days of [from, to): "26 December", "20 to 26 December" or
// "27 November to 26 December".
func dates(from, to time.Time) string {
	last := to.Add(-time.Nanosecond).In(telegram.Tehran)
	switch {
	case day(from).Equal(day(last)):
		return last.Format("2 January")
	case from.Month() == last.Month():
		return from.Format("2") + " to " + last.Format("2 January")
	default:
		return from.Format("2 January") + " to " + last.Format("2 January")
	}
}
