package shop

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"testing"
)

func TestFigureRegionsBoundDistinctPublicLabels(t *testing.T) {
	regions := figureRegions{}
	for i := range 1000 {
		label := fmt.Sprintf("Region %04d", i)
		for _, spelling := range []string{label, strings.ToUpper(label), strings.ToLower(label) + " "} {
			if err := regions.add(spelling); err != nil {
				t.Fatalf("valid region %q rejected: %v", spelling, err)
			}
		}
	}
	for _, duplicate := range []string{"", " Global ", " GLOBAL", "  REGION 0001 ", "region 0999 "} {
		if err := regions.add(duplicate); err != nil {
			t.Fatal(err)
		}
	}
	if err := regions.add("another region"); !errors.Is(err, ErrConflict) {
		t.Fatal("unbounded region set", err)
	}
	labels := regions.sorted()
	if len(labels) != 1000 || !slices.Equal(labels[:3], []string{"REGION 0000", "REGION 0001", "REGION 0002"}) {
		t.Fatal(len(labels), labels[:min(3, len(labels))])
	}
}
