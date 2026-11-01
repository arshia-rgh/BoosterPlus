package catalog

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func TestPromotionPolicyRejectsInventedAndAmbiguousOffers(t *testing.T) {
	t.Parallel()
	c := discoveryFixture()
	p := Promotion{Key: "reviewed", Title: "Reviewed offer", Target: "package", Package: c.Packages[0].Key, Variant: c.Packages[0].Variants[0].Key, StartsAt: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), EndsAt: time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC), Enabled: true}
	c.Discovery.Promotions = []Promotion{p}
	if issues := ValidateConfiguration(c, true); len(issues) > 0 {
		t.Fatal(issues)
	}
	cases := []struct {
		name   string
		change func(*Promotion)
	}{
		{"no end or count", func(p *Promotion) { p.EndsAt = time.Time{} }},
		{"count with unbounded coupon", func(p *Promotion) {
			n := 2
			p.CountLimit = &n
			p.EndsAt = time.Time{}
			p.CouponCode = "VALID"
			p.CouponVersion = 1
		}},
		{"reversed interval", func(p *Promotion) { p.EndsAt = p.StartsAt }},
		{"unsupported shop", func(p *Promotion) { p.Target = "shop" }},
		{"unreviewed coupon", func(p *Promotion) { p.CouponCode = "COUPON" }},
		{"unknown variant", func(p *Promotion) { p.Variant = "absent" }},
		{"negative priority", func(p *Promotion) { p.Priority = -1 }},
		{"excessive priority", func(p *Promotion) { p.Priority = 101 }},
		{"false quantity", func(p *Promotion) { p.ShowQuantity = true }},
		{"ambiguous target", func(p *Promotion) { p.ListingID = "00000000-0000-4000-8000-000000000000" }},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			next := clone(c)
			tc.change(&next.Discovery.Promotions[0])
			if len(ValidateConfiguration(next, true)) == 0 {
				t.Fatal("invalid promotion accepted")
			}
		})
	}
}

func TestPromotionCountLimitBoundsAndTargets(t *testing.T) {
	t.Parallel()
	limit := func(n int) *int { return &n }
	base := discoveryFixture()
	p := Promotion{Key: "limited", Title: "Limited offer", Target: "package", Package: base.Packages[0].Key, Variant: base.Packages[0].Variants[0].Key, StartsAt: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC), EndsAt: time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC), Enabled: true}
	cases := []struct {
		name  string
		value *int
		ok    bool
	}{
		{"no limit", nil, true},
		{"one", limit(1), true},
		{"maximum", limit(MaxCountLimit), true},
		{"zero", limit(0), false},
		{"negative", limit(-3), false},
		{"above maximum", limit(MaxCountLimit + 1), false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			c := clone(base)
			next := p
			next.CountLimit = tc.value
			c.Discovery.Promotions = []Promotion{next}
			issues := ValidateConfiguration(c, true)
			if tc.ok != (len(issues) == 0) {
				t.Fatalf("limit %v: issues %v", tc.value, issues)
			}
			for _, issue := range issues {
				if issue.Path != "discovery.promotions.0.count_limit" {
					t.Fatalf("issue on %q", issue.Path)
				}
			}
		})
	}
	// A package limit needs no finite capacity: it counts purchases, not stock.
	for _, target := range []string{"package", "shop"} {
		if !countLimitTarget(target) {
			t.Fatalf("%s rejected", target)
		}
	}
	for _, target := range []string{"news", "account"} {
		if countLimitTarget(target) {
			t.Fatalf("%s accepted", target)
		}
		c := clone(base)
		next := p
		next.Target, next.Package, next.Variant, next.CountLimit = target, "", "", limit(5)
		c.Discovery.Promotions = []Promotion{next}
		found := false
		for _, issue := range ValidateConfiguration(c, false) {
			found = found || issue.Path == "discovery.promotions.0.count_limit"
		}
		if !found {
			t.Fatalf("%s limit accepted", target)
		}
	}
}

func TestPromotionLegacyConfigurationHasNoLimit(t *testing.T) {
	t.Parallel()
	var p Promotion
	if err := json.Unmarshal([]byte(`{"key":"old","target":"package","show_quantity":true}`), &p); err != nil {
		t.Fatal(err)
	}
	if p.CountLimit != nil {
		t.Fatal("legacy promotion gained a limit")
	}
	raw, err := json.Marshal(p)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(raw), "count_limit") {
		t.Fatalf("absent limit serialized: %s", raw)
	}
}

func TestFeaturedRemaining(t *testing.T) {
	t.Parallel()
	n := func(v int) *int { return &v }
	cases := []struct {
		name      string
		limit     *int
		counted   int
		inventory *int
		want      *int
		basis     string
		visible   bool
	}{
		{"nothing shown", nil, 9, nil, nil, "", true},
		{"inventory only", nil, 9, n(7), n(7), RemainingInventory, true},
		{"limit only", n(10), 7, nil, n(3), RemainingLimit, true},
		{"limit below inventory", n(10), 7, n(20), n(3), RemainingLimit, true},
		{"inventory below limit", n(10), 2, n(4), n(4), RemainingInventory, true},
		{"equal prefers limit", n(10), 6, n(4), n(4), RemainingLimit, true},
		{"reached", n(10), 10, n(4), nil, "", false},
		{"exceeded", n(3), 5, nil, nil, "", false},
		{"no inventory left but limit open", n(10), 1, n(0), n(0), RemainingInventory, true},
	}
	for _, tc := range cases {
		got, basis, visible := featuredRemaining(tc.limit, tc.counted, tc.inventory)
		if visible != tc.visible || basis != tc.basis || (got == nil) != (tc.want == nil) || got != nil && *got != *tc.want {
			t.Fatalf("%s: got %v %q %v", tc.name, got, basis, visible)
		}
	}
}

func TestPurchasesFromStock(t *testing.T) {
	t.Parallel()
	n := func(v int) *int { return &v }
	cases := []struct {
		target  string
		units   *int
		minimum int
		want    *int
	}{
		{"shop", nil, 2, nil},
		{"shop", n(7), 2, n(3)},
		{"shop", n(1), 2, n(0)},
		{"shop", n(7), 1, n(7)},
		{"package", n(7), 2, n(7)},
	}
	for _, tc := range cases {
		got := purchasesFromStock(tc.target, tc.units, tc.minimum)
		if (got == nil) != (tc.want == nil) || got != nil && *got != *tc.want {
			t.Fatalf("%s %v/%d: got %v", tc.target, tc.units, tc.minimum, got)
		}
	}
	if _, _, err := FeaturedPurchasesQuery("game", Promotion{Target: "news"}); err == nil {
		t.Fatal("news count query accepted")
	}
}
