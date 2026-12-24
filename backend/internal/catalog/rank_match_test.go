package catalog

import (
	"regexp"
	"testing"
)

func TestDivisionOf(t *testing.T) {
	for name, test := range map[string]struct {
		rank, listed string
		want         bool
	}{
		"division":         {"Epic", "epic iv", true},
		"number":           {"Gold", "gold 3", true},
		"points":           {"Mythic", "mythic 25★", true},
		"division, points": {"Legend", "legend iii 4★", true},
		"name alone":       {"Epic", "epic", true},
		"longer name":      {"Ace", "ace master", false},
		"name with prefix": {"Mythic", "mythical glory", false},
		"literal text":     {"A.", "ab 1", false},
		"space in listing": {"Epic", " epic ", true},
		"space in filter":  {" Epic ", "epic iv", true},
		"space, division":  {"Epic", "epic iv ", true},
		"space, longer":    {"Ace ", "ace master", false},
	} {
		t.Run(name, func(t *testing.T) {
			if got := regexp.MustCompile(divisionOf(test.rank)).MatchString(test.listed); got != test.want {
				t.Fatalf("%q for %q = %v", test.rank, test.listed, got)
			}
		})
	}
}
