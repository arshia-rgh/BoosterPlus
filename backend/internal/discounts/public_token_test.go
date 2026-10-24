package discounts

import (
	"strings"
	"testing"
	"time"
)

func TestPublicTokensDoNotRevealFundingSource(t *testing.T) {
	id := "00000000-0000-4000-8000-000000000003"
	staff := Rule{ID: id, Version: 2}
	token := staff.Token()
	if token != SellerToken(id, 2) || !strings.HasPrefix(token, "p:") || len(token) != 66 || strings.Contains(token, id) {
		t.Fatal("public tokens must use one opaque source-independent format")
	}
	if token != staff.Token() || token == SellerToken(id, 3) || token == SellerToken("00000000-0000-4000-8000-000000000004", 2) {
		t.Fatal("tokens must remain stable only for the same captured identity/version")
	}
}

func TestPositiveCentSavingSurvivesZeroWholePercent(t *testing.T) {
	now := time.Date(2026, 10, 24, 0, 0, 0, 0, time.UTC)
	rule := Rule{ID: "00000000-0000-4000-8000-000000000005", Version: 1, Status: StatusActive, Definition: Definition{Scope: ScopeAll, Percent: 90, StartsAt: now.Add(-time.Hour)}}
	set := &Set{Now: now, Rules: []Rule{rule}}
	best := set.Best(Line{Target: ShopTarget("00000000-0000-4000-8000-000000000006"), Original: 1001, Floor: 1000, FloorReason: FloorSupplierCost}, "")
	if best == nil || !best.Outcome.Saves() || best.Outcome.FinalMinor != 1000 || best.Outcome.AmountOffMinor != 1 || best.Outcome.PercentOff != 0 {
		t.Fatalf("a one-cent after-floor saving must be retained: %+v", best)
	}
	view, captured := View("USD", 1001, best), Capture(best)
	if view.Discount == nil || view.AmountMinor != "1000" || view.OriginalMinor != "1001" || view.Discount.PercentOff != 0 || captured == nil || captured.AmountOffMinor != "1" || TokenOf(best) == "" {
		t.Fatal("public projection and immutable capture must preserve that saving")
	}
	account := AccountApply(1000, 90, 1049, FloorPurchaseCost)
	if !account.Saves() || account.PercentOff != 0 || account.FinalMinor != 1049 || account.AmountOffMinor != 1 || account.Account == nil {
		t.Fatalf("account cost floors must retain positive cent savings too: %+v", account)
	}
	if LineLabel(0) != "Discount" || (Outcome{OriginalMinor: 1000, FinalMinor: 1000}).Saves() {
		t.Fatal("a whole-percent label must not misstate a fractional saving")
	}
}
