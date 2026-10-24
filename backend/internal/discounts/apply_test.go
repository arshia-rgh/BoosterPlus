package discounts

import (
	"strconv"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/accountpricing"
)

func TestApplyNeverOverstatesAndRoundsSavingUp(t *testing.T) {
	for original := int64(101); original <= 20000; original += 7 {
		for _, percent := range []int{1, 5, 10, 15, 33, 50, 90} {
			out := Apply(original, percent, 0, "")
			if !out.Saves() {
				if original-(original*int64(percent)+99)/100 >= MinimumTotal && percent > 0 {
					t.Fatalf("%d at %d%%: expected a saving", original, percent)
				}
				continue
			}
			if out.FinalMinor < MinimumTotal || out.FinalMinor+out.AmountOffMinor != original {
				t.Fatalf("%d at %d%%: inconsistent %+v", original, percent, out)
			}
			if out.FloorReason == "" && out.PercentOff != percent && original > 100 {
				// The saving is rounded up, so the shown percent is at least the rule's.
				if out.PercentOff < percent {
					t.Fatalf("%d at %d%%: percent understated %d", original, percent, out.PercentOff)
				}
			}
			if int64(out.PercentOff)*original > out.AmountOffMinor*100 {
				t.Fatalf("%d at %d%%: percent overstated %d", original, percent, out.PercentOff)
			}
		}
	}
}

func TestApplyFloorsAndMinimum(t *testing.T) {
	cases := []struct {
		name            string
		original, floor int64
		percent         int
		final           int64
		reason          string
		saves           bool
	}{
		{"plain", 4500, 0, 10, 4050, "", true},
		{"ceil saving", 999, 0, 15, 849, "", true},
		{"supplier cost clamps", 1000, 950, 15, 950, FloorSupplierCost, true},
		{"cost at list price", 1000, 1000, 15, 1000, "", false},
		{"minimum total", 150, 0, 50, 100, FloorMinimum, true},
		{"at minimum never discounted", 100, 0, 50, 100, "", false},
		{"below minimum never discounted", 90, 0, 50, 90, "", false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			out := Apply(c.original, c.percent, c.floor, FloorSupplierCost)
			if out.FinalMinor != c.final || out.FloorReason != c.reason || out.Saves() != c.saves {
				t.Fatalf("got %+v", out)
			}
		})
	}
}

func TestAccountApplyChargesCommissionOnDiscountedBase(t *testing.T) {
	for base := int64(96); base <= 60000; base += 13 {
		for _, percent := range []int{1, 10, 25, 50} {
			out := AccountApply(base, percent, 0, "")
			original, _, _ := buyerTotal(base)
			if !out.Saves() {
				continue
			}
			want, err := accountpricing.BuyerPrice(out.Account.BaseMinor)
			if err != nil || *out.Account != want || want.TotalMinor != strconv.FormatInt(out.FinalMinor, 10) {
				t.Fatalf("base %d: snapshot %+v", base, out.Account)
			}
			if out.OriginalMinor != original || out.PercentOff < percent && out.FloorReason == "" {
				t.Fatalf("base %d at %d%%: understated %d", base, percent, out.PercentOff)
			}
			if int64(out.PercentOff)*original > (original-out.FinalMinor)*100 {
				t.Fatalf("base %d at %d%%: overstated", base, percent)
			}
			// Largest base: one more cent would exceed the advertised target.
			target := original - (original*int64(percent)+99)/100
			next, _, _ := buyerTotal(mustInt(t, out.Account.BaseMinor) + 1)
			if out.FloorReason == "" && (out.FinalMinor > target || next <= target) {
				t.Fatalf("base %d at %d%%: not the largest base", base, percent)
			}
		}
	}
}

func TestAccountApplyExample(t *testing.T) {
	out := AccountApply(20000, 10, 0, "")
	if out.OriginalMinor != 21000 || out.FinalMinor != 18900 || out.Account.BaseMinor != "18000" || out.Account.FeeMinor != "900" || out.PercentOff != 10 {
		t.Fatalf("got %+v %+v", out, out.Account)
	}
}

func TestAccountApplyPurchaseCostFloor(t *testing.T) {
	out := AccountApply(20000, 50, 18000, FloorPurchaseCost)
	if out.FloorReason != FloorPurchaseCost || out.FinalMinor < 18000 {
		t.Fatalf("floor ignored %+v", out)
	}
	smaller, _, _ := buyerTotal(mustInt(t, out.Account.BaseMinor) - 1)
	if smaller >= 18000 {
		t.Fatal("not the smallest base reaching the floor")
	}
}

func mustInt(t *testing.T, v string) int64 {
	t.Helper()
	n, err := strconv.ParseInt(v, 10, 64)
	if err != nil {
		t.Fatal(err)
	}
	return n
}

func rule(id string, percent int, scope string, mutate func(*Definition)) Rule {
	d := Definition{Name: id, Percent: percent, Scope: scope, StartsAt: time.Date(2026, 10, 1, 0, 0, 0, 0, time.UTC)}
	if mutate != nil {
		mutate(&d)
	}
	return Rule{ID: id, Version: 1, Status: StatusActive, CreatedAt: d.StartsAt, Definition: Normalize(d)}
}

func TestBestPicksLowestPriceAndRespectsScope(t *testing.T) {
	game := "00000000-0000-4000-8000-000000000001"
	other := "00000000-0000-4000-8000-000000000002"
	pack := Target{Kind: KindPackage, GameID: game, Key: "mythic"}
	now := time.Date(2026, 10, 23, 12, 0, 0, 0, time.UTC)
	end := now
	set := &Set{Now: now, Rules: []Rule{
		rule("all", 10, ScopeAll, nil),
		rule("boost", 20, ScopeCategory, func(d *Definition) { d.Category = CategoryBoost; d.Games = []string{other} }),
		rule("item", 5, ScopeItems, func(d *Definition) { d.Items = []Target{pack} }),
		rule("expired", 80, ScopeAll, func(d *Definition) { d.EndsAt = &end }),
		rule("shop", 60, ScopeCategory, func(d *Definition) { d.Category = CategoryShop }),
	}}
	best := set.Best(Line{Target: pack, Original: 4500}, "")
	if best == nil || best.Rule.ID != "all" || best.Outcome.FinalMinor != 4050 {
		t.Fatalf("best %+v", best)
	}
	if got := set.Best(Line{Target: pack, Original: 4500}, "all"); got == nil || got.Rule.ID != "item" {
		t.Fatalf("skip %+v", got)
	}
	excluded := rule("all", 10, ScopeAll, func(d *Definition) { d.Exclusions = []Target{pack} })
	if (&Set{Now: now, Rules: []Rule{excluded}}).Best(Line{Target: pack, Original: 4500}, "") != nil {
		t.Fatal("exclusion ignored")
	}
	if set.Best(Line{Target: Target{Kind: KindAccount, ID: game}, Original: 21000, AccountBase: 20000, SellerOwned: true}, "") != nil {
		t.Fatal("seller-owned listing discounted by a staff rule")
	}
	shop := set.Best(Line{Target: Target{Kind: KindShopProduct, ID: game}, GameID: other, Original: 1000, Floor: 900, FloorReason: FloorSupplierCost}, "")
	if shop == nil || shop.Rule.ID != "shop" || shop.Outcome.FinalMinor != 900 || shop.Outcome.FloorReason != FloorSupplierCost {
		t.Fatalf("floor-aware best %+v", shop)
	}
}

func TestPhaseBoundaries(t *testing.T) {
	start := time.Date(2026, 10, 23, 12, 0, 0, 0, time.UTC)
	end := start.Add(time.Hour)
	r := rule("x", 10, ScopeAll, func(d *Definition) { d.StartsAt = start; d.EndsAt = &end })
	for at, want := range map[time.Time]string{start.Add(-time.Nanosecond): PhaseScheduled, start: PhaseLive, end.Add(-time.Nanosecond): PhaseLive, end: PhaseExpired} {
		if got := r.Phase(at); got != want {
			t.Fatalf("%v: %s want %s", at, got, want)
		}
	}
}

func TestValidateBoundsAndOwnerGate(t *testing.T) {
	start := time.Date(2026, 10, 23, 0, 0, 0, 0, time.UTC)
	base := Definition{Name: "Weekend", Percent: 10, Scope: ScopeAll, StartsAt: start}
	if issues := Validate(base, AdminMaximum); len(issues) != 0 {
		t.Fatal(issues)
	}
	high := base
	high.Percent = 60
	if issues := Validate(high, AdminMaximum); len(issues) != 1 || issues[0].Path != "percent" {
		t.Fatal("administrator above 50 accepted", issues)
	}
	if issues := Validate(high, OwnerMaximum); len(issues) != 0 {
		t.Fatal("owner up to 90 rejected", issues)
	}
	high.Percent = 91
	if len(Validate(high, OwnerMaximum)) != 1 {
		t.Fatal("91 accepted")
	}
	mixed := base
	mixed.Scope = ScopeItems
	mixed.Items = []Target{{Kind: KindShopProduct, ID: "00000000-0000-4000-8000-000000000003"}, {Kind: KindAccount, ID: "00000000-0000-4000-8000-000000000004"}}
	if len(Validate(mixed, AdminMaximum)) == 0 {
		t.Fatal("mixed item kinds accepted")
	}
	backwards := base
	end := start
	backwards.EndsAt = &end
	if len(Validate(backwards, AdminMaximum)) == 0 {
		t.Fatal("end at start accepted")
	}
}

func TestAccountApplyNeverBelowFloorOrMinimum(t *testing.T) {
	for base := int64(1); base <= 3000; base++ {
		for _, percent := range []int{1, 7, 33, 50, 90} {
			for _, floor := range []int64{0, 150, 999} {
				out := AccountApply(base, percent, floor, FloorPurchaseCost)
				if !out.Saves() {
					continue
				}
				if out.FinalMinor < max(floor, MinimumTotal) {
					t.Fatalf("base %d at %d%% floor %d: total %d below the floor", base, percent, floor, out.FinalMinor)
				}
				discounted := mustInt(t, out.Account.BaseMinor)
				fee := mustInt(t, out.Account.FeeMinor)
				if base-(base-discounted)+fee != out.FinalMinor || out.OriginalMinor-out.AmountOffMinor != out.FinalMinor {
					t.Fatalf("base %d: breakdown does not reconcile %+v", base, out)
				}
			}
		}
	}
}
