package discounts

import (
	"testing"
	"time"
)

func TestReachesOnlyLiveRulesForTheCategory(t *testing.T) {
	now := time.Date(2026, 10, 24, 12, 0, 0, 0, time.UTC)
	ended := now.Add(-time.Second)
	shopItem := ShopTarget("00000000-0000-4000-8000-000000000005")
	for _, tc := range []struct {
		name  string
		rules []Rule
		want  bool
	}{
		{"no rules", nil, false},
		{"everything", []Rule{rule("all", 10, ScopeAll, nil)}, true},
		{"shop category", []Rule{rule("shop", 10, ScopeCategory, func(d *Definition) { d.Category = CategoryShop })}, true},
		{"boost category", []Rule{rule("boost", 10, ScopeCategory, func(d *Definition) { d.Category = CategoryBoost })}, false},
		{"shop item", []Rule{rule("item", 10, ScopeItems, func(d *Definition) { d.Items = []Target{shopItem} })}, true},
		{"expired everything", []Rule{rule("old", 10, ScopeAll, func(d *Definition) { d.EndsAt = &ended })}, false},
	} {
		if got := (&Set{Now: now, Rules: tc.rules}).Reaches(CategoryShop); got != tc.want {
			t.Fatalf("%s: %v", tc.name, got)
		}
	}
	var none *Set
	if none.Reaches(CategoryShop) {
		t.Fatal("nil set reaches")
	}
}

func TestFloorBoundFailsClosed(t *testing.T) {
	line := Line{Target: ShopTarget("00000000-0000-4000-8000-000000000006"), Original: 1000}
	if got, ok := (Floor{}).Bound(line); !ok || got.Floor != 0 {
		t.Fatal("manual product", got, ok)
	}
	if got, ok := (Floor{Minor: 950, Supplier: true}).Bound(line); !ok || got.Floor != 950 || got.FloorReason != FloorSupplierCost {
		t.Fatal("supplier product", got, ok)
	}
	if _, ok := (Floor{Supplier: true, Unreadable: true}).Bound(line); ok {
		t.Fatal("unreadable supplier cost must not be discounted")
	}
}

func TestCommissionBaseAndParseMinor(t *testing.T) {
	for _, tc := range []struct {
		name           string
		commission     any
		base           int64
		undiscountable bool
	}{
		{"legacy without commission", nil, 0, false},
		{"base", map[string]any{"base_minor": "20000"}, 20000, false},
		{"missing base", map[string]any{}, 0, true},
		{"numeric base", map[string]any{"base_minor": 20000.0}, 0, true},
		{"unparseable base", map[string]any{"base_minor": "20.00"}, 0, true},
		{"zero base", map[string]any{"base_minor": "0"}, 0, true},
		{"malformed commission", "x", 0, true},
	} {
		base, undiscountable := CommissionBase(tc.commission)
		if base != tc.base || undiscountable != tc.undiscountable {
			t.Fatalf("%s: %d %v", tc.name, base, undiscountable)
		}
	}
	for value, want := range map[string]bool{"1": true, "999999999999": true, "0": false, "-5": false, "": false, "1.5": false} {
		if _, ok := ParseMinor(value); ok != want {
			t.Fatalf("ParseMinor(%q) = %v", value, ok)
		}
	}
}

func TestUndiscountableListingKeepsItsPrice(t *testing.T) {
	set := &Set{Now: time.Date(2026, 10, 24, 12, 0, 0, 0, time.UTC), Rules: []Rule{rule("all", 50, ScopeAll, nil)}}
	listing := Listing{ID: "00000000-0000-4000-8000-000000000007", Origin: "playora", Currency: "USD", Total: 21000, Base: 20000}
	price, err := set.Account(t.Context(), nil, listing)
	if err != nil || price.View.Discount == nil {
		t.Fatal("staff listing not discounted", price, err)
	}
	listing.Undiscountable = true
	price, err = set.Account(t.Context(), nil, listing)
	if err != nil || price.View.Discount != nil || price.View.AmountMinor != "21000" {
		t.Fatal("undiscountable listing discounted", price, err)
	}
}
