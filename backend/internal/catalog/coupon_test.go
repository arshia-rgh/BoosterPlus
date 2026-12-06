package catalog

import (
	"math/big"
	"testing"
	"time"
)

func couponFixture(now time.Time) CouponDefinition {
	return CouponDefinition{Code: "TEST50", Name: "Synthetic coupon", Enabled: true, Kind: "percentage", Value: "50", Currency: "USD", StartsAt: now.Add(-time.Hour), EndsAt: now.Add(time.Hour), MinimumSubtotal: "0", Categories: []string{"boosting"}, CustomerLimit: 1}
}
func TestCouponExactEligibilityAndRounding(t *testing.T) {
	t.Parallel()
	now := time.Now()
	cases := []struct {
		name                                    string
		change                                  func(*CouponDefinition)
		subtotal, currency, game, service, pack string
		valid                                   bool
		amount                                  string
	}{
		{"round after discount", func(_ *CouponDefinition) {}, "1000.5", "USD", "game", "service", "", true, "500"},
		{"fixed floor", func(c *CouponDefinition) { c.Kind = "fixed"; c.Value = "1000" }, "100.5", "USD", "game", "service", "", true, "100"},
		{"percent floor", func(c *CouponDefinition) { c.Value = "100" }, "100.5", "USD", "game", "service", "", true, "100"},
		{"maximum discount", func(c *CouponDefinition) { c.MaximumDiscount = "10" }, "1000.5", "USD", "game", "service", "", true, "991"},
		{"minimum subtotal", func(c *CouponDefinition) { c.MinimumSubtotal = "101" }, "100.5", "USD", "game", "service", "", false, ""},
		{"starts inclusive", func(c *CouponDefinition) { c.StartsAt = now }, "1000", "USD", "game", "service", "", true, "500"},
		{"ends exclusive", func(c *CouponDefinition) { c.EndsAt = now }, "100", "USD", "game", "service", "", false, ""},
		{"not started", func(c *CouponDefinition) { c.StartsAt = now.Add(time.Minute) }, "100", "USD", "game", "service", "", false, ""},
		{"disabled", func(c *CouponDefinition) { c.Enabled = false }, "100", "USD", "game", "service", "", false, ""},
		{"currency mismatch", func(_ *CouponDefinition) {}, "100", "EUR", "game", "service", "", false, ""},
		{"game mismatch", func(c *CouponDefinition) { c.Games = []string{"other"} }, "100", "USD", "game", "service", "", false, ""},
		{"service mismatch", func(c *CouponDefinition) { c.Games = []string{"game"}; c.Services = []string{"other"} }, "100", "USD", "game", "service", "", false, ""},
		{"package mismatch", func(c *CouponDefinition) { c.Games = []string{"game"}; c.Packages = []string{"pack"} }, "100", "USD", "game", "service", "", false, ""},
		{"matching offer", func(c *CouponDefinition) {
			c.Games = []string{"game"}
			c.Services = []string{"service"}
			c.Packages = []string{"pack"}
		}, "1000", "USD", "game", "service", "pack", true, "500"},
		{"same keys cannot overwrite scope", func(c *CouponDefinition) {
			c.Games = []string{"other"}
			c.Services = []string{"same"}
			c.Packages = []string{"same"}
		}, "100", "USD", "same", "same", "same", false, ""},
		{"at minimum", func(_ *CouponDefinition) {}, "100", "USD", "game", "service", "", false, ""},
		{"below minimum", func(_ *CouponDefinition) {}, "99", "USD", "game", "service", "", false, ""},
		{"oversized fixed stays at the 90% bound", func(c *CouponDefinition) { c.Kind = "fixed"; c.Value = "999999" }, "1234", "USD", "game", "service", "", true, "123"},
		{"stored 100% coupon stays at the 90% bound", func(c *CouponDefinition) { c.Value = "100" }, "10000", "USD", "game", "service", "", true, "1000"},
		{"90% rounds like automatic discounts", func(c *CouponDefinition) { c.Value = "90" }, "1001", "USD", "game", "service", "", true, "100"},
		{"one minor unit", func(_ *CouponDefinition) {}, "1", "USD", "game", "service", "", false, ""},
		{"no effective discount", func(c *CouponDefinition) { c.Value = "0.000001" }, "100", "USD", "game", "service", "", false, ""},
		{"resale excluded", func(c *CouponDefinition) { c.Categories = []string{"account_resale"} }, "100", "USD", "game", "service", "", false, ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			c := couponFixture(now)
			tc.change(&c)
			subtotal, ok := new(big.Rat).SetString(tc.subtotal)
			if !ok {
				t.Fatal("bad fixture")
			}
			total, valid := couponAmount(c, subtotal, tc.currency, tc.game, tc.service, tc.pack, "boosting", now)
			if valid != tc.valid {
				t.Fatal(valid)
			}
			if valid && rounded(total).String() != tc.amount {
				t.Fatal(total, tc.amount)
			}
		})
	}
}
func TestCouponPolicyValidation(t *testing.T) {
	t.Parallel()
	now := time.Now()
	cases := map[string]func(*CouponDefinition){
		"lowercase code": func(c *CouponDefinition) { c.Code = "coupon" }, "short code": func(c *CouponDefinition) { c.Code = "AB" }, "unicode code": func(c *CouponDefinition) { c.Code = "ＣＯＤＥ" }, "negative": func(c *CouponDefinition) { c.Value = "-1" }, "fractional fixed": func(c *CouponDefinition) { c.Kind = "fixed"; c.Value = "1.5" }, "over 100": func(c *CouponDefinition) { c.Value = "100.01" }, "currency": func(c *CouponDefinition) { c.Currency = "BTC" }, "zero cap": func(c *CouponDefinition) { c.MaximumDiscount = "0" }, "negative min": func(c *CouponDefinition) { c.MinimumSubtotal = "-1" }, "window": func(c *CouponDefinition) { c.EndsAt = c.StartsAt }, "huge limit": func(c *CouponDefinition) { c.GlobalLimit = 1000001 }, "negative limit": func(c *CouponDefinition) { c.CustomerLimit = -1 }, "scope missing game": func(c *CouponDefinition) { c.Services = []string{"boost"} }, "duplicate scope": func(c *CouponDefinition) { c.Games = []string{"same", "same"} }, "no category": func(c *CouponDefinition) { c.Categories = nil }, "bad category": func(c *CouponDefinition) { c.Categories = []string{"wallet"} },
	}
	for name, change := range cases {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			c := couponFixture(now)
			change(&c)
			if len(validateCoupon(c)) == 0 {
				t.Fatal("invalid policy accepted")
			}
		})
	}
}
func TestCouponRoleLimits(t *testing.T) {
	t.Parallel()
	now := time.Now()
	cases := []struct {
		name         string
		change       func(*CouponDefinition)
		admin, owner bool
		adminMessage string
	}{
		{"admin percentage limit", func(c *CouponDefinition) { c.Value = "50" }, true, true, ""},
		{"above admin percentage", func(c *CouponDefinition) { c.Value = "50.01" }, false, true, "Discounts above 50% need the owner. Enter 50 or less."},
		{"owner percentage limit", func(c *CouponDefinition) { c.Value = "90" }, false, true, ""},
		{"above owner percentage", func(c *CouponDefinition) { c.Value = "90.000001" }, false, false, ""},
		{"full discount", func(c *CouponDefinition) { c.Value = "100" }, false, false, ""},
		{"fixed within admin share", func(c *CouponDefinition) { c.Kind = "fixed"; c.Value = "500"; c.MinimumSubtotal = "1000" }, true, true, ""},
		{"fixed above admin share", func(c *CouponDefinition) { c.Kind = "fixed"; c.Value = "501"; c.MinimumSubtotal = "1000" }, false, true, "A fixed coupon can be at most 50% of the minimum subtotal. Raise the minimum subtotal or lower the amount."},
		{"fixed within owner share", func(c *CouponDefinition) { c.Kind = "fixed"; c.Value = "900"; c.MinimumSubtotal = "1000" }, false, true, ""},
		{"fixed above owner share", func(c *CouponDefinition) { c.Kind = "fixed"; c.Value = "901"; c.MinimumSubtotal = "1000" }, false, false, ""},
		{"fixed without minimum subtotal", func(c *CouponDefinition) { c.Kind = "fixed"; c.Value = "1"; c.MinimumSubtotal = "0" }, false, false, ""},
		{"disabled coupon can be switched off", func(c *CouponDefinition) { c.Value = "100"; c.Enabled = false }, true, true, ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			c := couponFixture(now)
			tc.change(&c)
			if len(validateCoupon(c)) > 0 {
				t.Fatal("fixture invalid", validateCoupon(c))
			}
			admin, owner := couponLimitIssues(c, false), couponLimitIssues(c, true)
			if (len(admin) == 0) != tc.admin || (len(owner) == 0) != tc.owner {
				t.Fatal(admin, owner)
			}
			if tc.adminMessage != "" && (admin[0].Path != "value" || admin[0].Message != tc.adminMessage) {
				t.Fatal(admin)
			}
			if !tc.owner && c.Kind == "percentage" && owner[0].Message != "Discounts above 90% are not allowed. Enter 90 or less." {
				t.Fatal(owner)
			}
		})
	}
}
