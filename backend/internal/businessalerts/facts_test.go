package businessalerts

import (
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
)

func TestWording(t *testing.T) {
	for minor, want := range map[string]string{"0": "USD 0.00", "5": "USD 0.05", "1234": "USD 12.34", "123456": "USD 1,234.56", "123456789": "USD 1,234,567.89"} {
		if got, err := money("USD", minor); err != nil || got != want {
			t.Error(minor, got, err)
		}
	}
	for _, minor := range []string{"", "-1", "1.5"} {
		if got, err := money("USD", minor); err == nil {
			t.Error("a wrong amount was shown", minor, got)
		}
	}
	for d, want := range map[time.Duration]string{15 * time.Minute: "15 min", 119 * time.Minute: "1 h", 47 * time.Hour: "47 h", 49 * time.Hour: "2 days"} {
		if got := span(d); got != want {
			t.Error(d, got)
		}
	}
	for name, want := range map[string]string{"Rank boost": "rank boost", "MPL pass": "MPL pass", "": "", "X": "x"} {
		if got := lowerFirst(name); got != want {
			t.Error(name, got)
		}
	}
	r := renderer{now: func() time.Time { return time.Date(2026, 12, 26, 20, 30, 0, 0, time.UTC) }} // Midnight in Tehran.
	for at, want := range map[time.Time]string{r.now(): "Paid at 00:00", r.now().Add(-time.Minute): "Paid 26 Dec, 23:59"} {
		if got := r.paidAt(at); got != want {
			t.Error(at, got)
		}
	}
	m := mark(message{Title: "Needs you: withdrawal, USD 1.00"}, true)
	if m.Title != "Staff test. Needs you: withdrawal, USD 1.00" || m.Short != "Staff test. Withdrawal, USD 1.00" {
		t.Error("a staff test looks like a customer's", m)
	}
}

// A listing title is the seller's own text and can hold a player's name.
func TestItemNeverShowsSellerText(t *testing.T) {
	account := &ent.Order{Kind: order.KindAccount, GameName: "Mobile Legends", AccountSnapshot: map[string]any{"product": map[string]any{"title": "PlayerName's account"}}}
	if got := orderItem(account); got != "Mobile Legends, account" {
		t.Error(got)
	}
	shop := &ent.Order{Kind: order.KindShop, GameName: "Mobile Legends", ShopSnapshot: map[string]any{"quantity": float64(2), "product": map[string]any{"category": "Diamonds"}}}
	if got := orderItem(shop); got != "Mobile Legends, diamonds, 2 pieces" {
		t.Error(got)
	}
}
