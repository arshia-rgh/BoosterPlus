package catalog

import (
	"testing"
	"time"
)

// Card #466: the ceiling is per slug per minute, for every visitor together.
func TestHomeViewGateCapsEachSlugPerMinute(t *testing.T) {
	t.Parallel()
	var g homeViewGate
	at := time.Date(2026, 12, 8, 10, 0, 5, 0, time.UTC)
	for i, want := range []bool{true, true, false, false} {
		if got := g.allow("dota-2", 2, at); got != want {
			t.Fatalf("view %d allowed = %v", i, got)
		}
	}
	if !g.allow("valorant", 2, at) {
		t.Fatal("another slug shares the spent ceiling")
	}
	if !g.allow("dota-2", 2, at.Add(time.Minute)) {
		t.Fatal("the next minute must count again")
	}
	if g.allow("dota-2", 0, at.Add(2*time.Minute)) {
		t.Fatal("a zero ceiling counted")
	}
}
