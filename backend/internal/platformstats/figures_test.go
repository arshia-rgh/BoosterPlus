package platformstats

import (
	"math"
	"slices"
	"testing"
)

func TestPublicFigureMilestones(t *testing.T) {
	for n, want := range map[int]int{0: 0, 1: 1, 4: 1, 5: 5, 9: 5, 10: 10, 24: 10, 25: 25, 49: 25, 50: 50, 99: 50, 100: 100, 139: 100, 149: 100, 150: 150, 199: 150, 200: 200, 249: 200, 250: 250, 999: 500, 1000: 1000, 1500: 1500, 2000: 2000, 2500: 2500} {
		if got := floor(n); got != want {
			t.Fatalf("floor(%d)=%d; want %d", n, got, want)
		}
	}
	if got := floor(math.MaxInt); got <= 0 || got > math.MaxInt {
		t.Fatalf("invalid final rung %d", got)
	}
}
func TestPublicFigureRegionsAndPublishedSupport(t *testing.T) {
	n, labels := regionalFigures([]string{"global", " GLOBAL ", "", " Brazil", "Brazil", "brazil", "Malaysia", "Indonesia", "Poland", "Singapore", "Thailand"})
	if n != 5 || !slices.Equal(labels, []string{"Brazil", "Indonesia", "Malaysia"}) {
		t.Fatal(n, labels)
	}
	for _, text := range []string{"24/7 may be introduced soon.", "Our support is no longer available 24/7.", "We no longer say Our support is available 24/7."} {
		if supportAroundClock(text) {
			t.Fatal("unqualified coverage", text)
		}
	}
	if !supportAroundClock("The published terms apply. Our support is available 24/7. Contact support.") {
		t.Fatal("published hours ignored")
	}
}
