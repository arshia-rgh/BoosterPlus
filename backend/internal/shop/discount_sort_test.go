package shop

import (
	"slices"
	"strconv"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
)

const (
	sortGame  = "00000000-0000-4000-8000-0000000000a1"
	otherGame = "00000000-0000-4000-8000-0000000000a2"
	productA  = "00000000-0000-4000-8000-000000000001"
	productB  = "00000000-0000-4000-8000-000000000002"
	productC  = "00000000-0000-4000-8000-000000000003"
	productD  = "00000000-0000-4000-8000-000000000004"
)

var sortNow = time.Date(2026, 10, 24, 12, 0, 0, 0, time.UTC)

func sortRule(id string, percent int, mutate func(*discounts.Definition)) discounts.Rule {
	d := discounts.Definition{Name: id, Percent: percent, Scope: discounts.ScopeAll, StartsAt: sortNow.Add(-time.Hour)}
	if mutate != nil {
		mutate(&d)
	}
	return discounts.Rule{ID: id, Version: 1, Status: discounts.StatusActive, CreatedAt: d.StartsAt, Definition: discounts.Normalize(d)}
}

func sortProduct(amount string, variants ...Variant) Definition {
	value := Definition{Title: "Elite Bundle", Variants: []Variant{{Key: "base", Region: "Global", Currency: "USD", UnitAmountMinor: amount, MinQuantity: 1, MaxQuantity: 10, Enabled: true}}}
	value.Variants = append(value.Variants, variants...)
	return value
}

type sortCase struct {
	id    string
	value Definition
	floor discounts.Floor
}

func orderedIDs(t *testing.T, set *discounts.Set, order string, products []sortCase) ([]string, map[string]shopOrderKey) {
	t.Helper()
	keys := map[string]shopOrderKey{}
	list := []shopOrderKey{}
	for _, p := range products {
		key, err := newShopOrderKey(p.id, sortGame, p.value, set, p.floor)
		if err != nil {
			t.Fatal(p.id, err)
		}
		keys[p.id] = key
		list = append(list, key)
	}
	slices.SortFunc(list, func(a, b shopOrderKey) int { return compareShopKey(a, b, order) })
	ids := make([]string, len(list))
	for i, key := range list {
		ids[i] = key.ID
	}
	return ids, keys
}

func TestShopPriceSortUsesEffectiveDiscountedPrice(t *testing.T) {
	products := []sortCase{
		{productA, sortProduct("1000"), discounts.Floor{}},
		{productB, sortProduct("900"), discounts.Floor{}},
		{productC, sortProduct("1200"), discounts.Floor{}},
	}
	itemC := []discounts.Target{discounts.ShopTarget(productC)}
	expired := sortNow.Add(-time.Minute)
	for _, tc := range []struct {
		name    string
		rules   []discounts.Rule
		asc     []string
		amounts map[string]int64
	}{
		{"no rule keeps base order", nil, []string{productB, productA, productC}, map[string]int64{productA: 1000, productB: 900, productC: 1200}},
		{"per-item rule reorders", []discounts.Rule{sortRule("item", 30, func(d *discounts.Definition) { d.Scope, d.Items = discounts.ScopeItems, itemC })},
			[]string{productC, productB, productA}, map[string]int64{productC: 840, productB: 900, productA: 1000}},
		{"shop category rule applies to all", []discounts.Rule{sortRule("shop", 10, func(d *discounts.Definition) { d.Scope, d.Category = discounts.ScopeCategory, discounts.CategoryShop })},
			[]string{productB, productA, productC}, map[string]int64{productA: 900, productB: 810, productC: 1080}},
		{"other category does not apply", []discounts.Rule{sortRule("boost", 50, func(d *discounts.Definition) { d.Scope, d.Category = discounts.ScopeCategory, discounts.CategoryBoost })},
			[]string{productB, productA, productC}, map[string]int64{productA: 1000, productB: 900, productC: 1200}},
		{"everything rule with an exclusion", []discounts.Rule{sortRule("all", 20, func(d *discounts.Definition) { d.Exclusions = []discounts.Target{discounts.ShopTarget(productB)} })},
			[]string{productA, productB, productC}, map[string]int64{productA: 800, productB: 900, productC: 960}},
		{"expired rule is ignored", []discounts.Rule{sortRule("old", 50, func(d *discounts.Definition) { d.Scope, d.Items, d.EndsAt = discounts.ScopeItems, itemC, &expired })},
			[]string{productB, productA, productC}, map[string]int64{productC: 1200}},
		{"other game rule is ignored", []discounts.Rule{sortRule("game", 50, func(d *discounts.Definition) { d.Games = []string{otherGame} })},
			[]string{productB, productA, productC}, map[string]int64{productC: 1200}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			set := &discounts.Set{Now: sortNow, Rules: tc.rules}
			asc, keys := orderedIDs(t, set, "price_asc", products)
			if !slices.Equal(asc, tc.asc) {
				t.Fatalf("price_asc %v want %v", asc, tc.asc)
			}
			desc, _ := orderedIDs(t, set, "price_desc", products)
			slices.Reverse(desc)
			if !slices.Equal(desc, tc.asc) {
				t.Fatalf("price_desc is not the reverse: %v", desc)
			}
			for id, want := range tc.amounts {
				if keys[id].Amount != want {
					t.Fatalf("%s key %d want %d", id, keys[id].Amount, want)
				}
			}
			// The key is exactly the card price customers see.
			for _, p := range products {
				card := withPrices(set, p.floor, PublicProduct{ID: p.id, GameID: sortGame, Definition: p.value})
				if card.From == nil || card.From.AmountMinor != strconv.FormatInt(keys[p.id].Amount, 10) || card.From.Currency != keys[p.id].Currency {
					t.Fatalf("%s card %+v key %+v", p.id, card.From, keys[p.id])
				}
			}
		})
	}
}

func TestShopPriceSortNeverBelowFloors(t *testing.T) {
	deep := []discounts.Rule{sortRule("deep", 90, nil)}
	set := &discounts.Set{Now: sortNow, Rules: deep}
	products := []sortCase{
		// Supplier cost clamps 90% off 1000 at 950.
		{productA, sortProduct("1000"), discounts.Floor{Minor: 950, Supplier: true}},
		// Manual shop products may discount below USD 1.00.
		{productB, sortProduct("300"), discounts.Floor{}},
		// An unreadable supplier cost keeps the full price.
		{productC, sortProduct("400"), discounts.Floor{Supplier: true, Unreadable: true}},
	}
	asc, keys := orderedIDs(t, set, "price_asc", products)
	if keys[productA].Amount != 950 || keys[productB].Amount != 30 || keys[productC].Amount != 400 {
		t.Fatalf("floors ignored %+v", keys)
	}
	if !slices.Equal(asc, []string{productB, productC, productA}) {
		t.Fatalf("order %v", asc)
	}
}

func TestShopPriceSortTiesAndCurrencies(t *testing.T) {
	// A discounted 1000 and a plain 800 tie at 800: the stable tie-break
	// (kind, region, diamonds, then ID) decides, in both directions.
	item := []discounts.Target{discounts.ShopTarget(productB)}
	set := &discounts.Set{Now: sortNow, Rules: []discounts.Rule{sortRule("item", 20, func(d *discounts.Definition) { d.Scope, d.Items = discounts.ScopeItems, item })}}
	products := []sortCase{
		{productB, sortProduct("1000"), discounts.Floor{}},
		{productA, sortProduct("800"), discounts.Floor{}},
		// EUR is a separate group after USD even though nominally cheaper.
		{productD, Definition{Title: "Elite Bundle", Variants: []Variant{{Key: "eur", Region: "Global", Currency: "EUR", UnitAmountMinor: "200", MinQuantity: 1, MaxQuantity: 10, Enabled: true}}}, discounts.Floor{}},
		// A product with a cheaper nominal EUR variant still sorts by its USD price.
		{productC, sortProduct("900", Variant{Key: "eur", Region: "Global", Currency: "EUR", UnitAmountMinor: "150", MinQuantity: 1, MaxQuantity: 10, Enabled: true}), discounts.Floor{}},
	}
	for _, order := range []string{"price_asc", "price_desc"} {
		ids, keys := orderedIDs(t, set, order, products)
		want := []string{productA, productB, productC, productD}
		if order == "price_desc" {
			want = []string{productC, productA, productB, productD}
		}
		if !slices.Equal(ids, want) {
			t.Fatalf("%s %v want %v", order, ids, want)
		}
		if keys[productC].Currency != "USD" || keys[productC].Amount != 900 {
			t.Fatalf("cross-currency key %+v", keys[productC])
		}
	}
	card := withPrices(set, discounts.Floor{}, PublicProduct{ID: productC, GameID: sortGame, Definition: products[3].value})
	if card.From == nil || card.From.Currency != "USD" || card.From.AmountMinor != "900" {
		t.Fatalf("card from compared amounts across currencies %+v", card.From)
	}
}

func TestShopPriceSortCursorRoundTripsEffectiveKey(t *testing.T) {
	set := &discounts.Set{Now: sortNow, Rules: []discounts.Rule{sortRule("all", 15, nil)}}
	key, err := newShopOrderKey(productA, sortGame, sortProduct("999"), set, discounts.Floor{})
	if err != nil || key.Amount != 849 {
		t.Fatal(key, err)
	}
	input := BrowseInput{Slug: "fixture", Sort: "price_asc"}
	cursor, err := input.encodeOrderCursor(key)
	if err != nil {
		t.Fatal(err)
	}
	input.After = cursor
	got, err := input.orderCursor()
	if err != nil || got != key {
		t.Fatal(got, err)
	}
}
