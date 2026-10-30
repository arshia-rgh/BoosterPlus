package discounts

import "testing"

func TestShopDiscountKeepsPositiveTotalAndActualCostFloor(t *testing.T) {
	for _, tc := range []struct {
		name                  string
		original, floor, want int64
		percent               int
		reason                string
	}{
		{"sub-dollar manual", 40, 0, 20, 50, ""},
		{"sub-dollar supplier", 40, 35, 35, 50, FloorSupplierCost},
		{"rounded supplier cost", 88, 77, 77, 50, FloorSupplierCost},
		{"two cents stays positive", 2, 0, 1, 90, FloorMinimum},
		{"rounding cannot exceed ninety percent", 19, 0, 2, 90, FloorMinimum},
		{"one cent unchanged", 1, 0, 1, 90, ""},
		{"at cost unchanged", 35, 35, 35, 50, ""},
		{"cost above retail unchanged", 35, 36, 35, 50, ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			rule := Rule{Definition: Definition{Percent: tc.percent}}
			out := rule.Evaluate(Line{Target: ShopTarget("fixture"), Original: tc.original, Floor: tc.floor, FloorReason: FloorSupplierCost})
			if out.FinalMinor != tc.want || out.FinalMinor < 1 || out.FinalMinor+out.AmountOffMinor != tc.original || out.PercentOff > OwnerMaximum || out.FloorReason != tc.reason {
				t.Fatalf("unexpected shop discount %+v", out)
			}
		})
	}
}

func TestShopMinimumExceptionDoesNotChangeBoostOrAccounts(t *testing.T) {
	rule := Rule{Definition: Definition{Percent: 90}}
	for _, target := range []Target{{Kind: KindPackage}, {Kind: KindBoostService}, {Kind: KindAccount}} {
		out := rule.Evaluate(Line{Target: target, Original: 150})
		if out.FinalMinor != MinimumTotal || out.FloorReason != FloorMinimum {
			t.Fatalf("non-shop floor changed: %s %+v", target.Kind, out)
		}
	}
	if out := AccountApply(150, 90, 0, ""); out.FinalMinor < MinimumTotal {
		t.Fatal("account commission floor changed", out)
	}
}
