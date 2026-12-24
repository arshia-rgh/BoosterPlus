package orders_test

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/order"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/orders"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/resale"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
)

// stored mirrors how Ent decodes a JSON column: objects as map[string]any.
func stored(t *testing.T, value any) map[string]any {
	t.Helper()
	raw, err := json.Marshal(value)
	if err != nil {
		t.Fatal(err)
	}
	out := map[string]any{}
	if err = json.Unmarshal(raw, &out); err != nil {
		t.Fatal(err)
	}
	return out
}

func release(t *testing.T) map[string]any {
	return stored(t, catalog.Release{ID: "release-1", Configuration: catalog.Configuration{
		Name: "Mobile Legends",
		Services: []catalog.ServiceDefinition{
			{Key: "rank_boost", Name: "Custom rank boost"},
			{Key: "other", Name: "Classic wins"},
		},
		Packages: []catalog.Package{
			{Key: "legend_to_mythic", Name: "Legend to Mythic", Service: "other", Variants: []catalog.Variant{{Key: "standard", Name: "Wrong service"}}},
			{Key: "legend_to_mythic", Name: " Legend  to\tMythic ", Service: "rank_boost", Variants: []catalog.Variant{{Key: "standard", Name: "Standard"}, {Key: "same", Name: "legend to mythic"}}},
		},
	}})
}

func TestOrderTitleNamesWhatWasBoughtFromImmutableSnapshots(t *testing.T) {
	t.Parallel()
	shopSnapshot := stored(t, shop.Purchase{Product: shop.Definition{Title: "514 Diamonds", Description: "private-ish text"}, Variant: shop.Variant{Key: "global", Label: "Global"}, Quantity: 2, AmountMinor: "999"})
	accountSnapshot := stored(t, resale.PublicListing{ID: "listing", Product: resale.Product{Title: "Mythic account, 120 skins", Description: "long"}})
	for _, scenario := range []struct {
		name string
		row  ent.Order
		want string
	}{
		{"custom boost uses the captured service name", ent.Order{Kind: order.KindCustom, Service: "rank_boost", Snapshot: release(t)}, "Custom rank boost"},
		{"package uses package and variant, normalized", ent.Order{Kind: order.KindPackage, Service: "rank_boost", PackageKey: "legend_to_mythic", VariantKey: "standard", Snapshot: release(t)}, "Legend to Mythic · Standard"},
		{"package variant repeating the name is not doubled", ent.Order{Kind: order.KindPackage, Service: "rank_boost", PackageKey: "legend_to_mythic", VariantKey: "same", Snapshot: release(t)}, "Legend to Mythic"},
		{"package with an unknown variant keeps the package", ent.Order{Kind: order.KindPackage, Service: "rank_boost", PackageKey: "legend_to_mythic", VariantKey: "gone", Snapshot: release(t)}, "Legend to Mythic"},
		{"package missing from the snapshot falls back to its service", ent.Order{Kind: order.KindPackage, Service: "rank_boost", PackageKey: "gone", Snapshot: release(t)}, "Custom rank boost"},
		{"shop uses product and variant", ent.Order{Kind: order.KindShop, Service: "shop", ShopSnapshot: shopSnapshot, Snapshot: release(t)}, "514 Diamonds · Global"},
		{"account uses the reviewed listing title", ent.Order{Kind: order.KindAccount, Service: "account_sale", AccountSnapshot: accountSnapshot}, "Mythic account, 120 skins"},
		{"unknown service gives no title", ent.Order{Kind: order.KindCustom, Service: "retired", Snapshot: release(t)}, ""},
		{"missing catalog snapshot gives no title", ent.Order{Kind: order.KindCustom, Service: "rank_boost"}, ""},
		{"shop without a snapshot is not named from the game", ent.Order{Kind: order.KindShop, Service: "shop", Snapshot: release(t)}, ""},
		{"account without a snapshot gives no title", ent.Order{Kind: order.KindAccount}, ""},
		{"malformed shapes give no title", ent.Order{Kind: order.KindShop, ShopSnapshot: map[string]any{"product": "514 Diamonds", "variant": []any{"x"}}}, ""},
		{"blank product title gives no title", ent.Order{Kind: order.KindShop, ShopSnapshot: map[string]any{"product": map[string]any{"title": "   "}, "variant": map[string]any{"label": "Global"}}}, ""},
	} {
		t.Run(scenario.name, func(t *testing.T) {
			t.Parallel()
			row := scenario.row
			if got := orders.OrderTitle(&row); got != scenario.want {
				t.Fatalf("got %q, want %q", got, scenario.want)
			}
		})
	}
}

func TestPublicPurchaseNamesOnlyTheSortOfPurchase(t *testing.T) {
	for _, test := range []struct {
		row        *ent.Order
		kind, name string
	}{
		{&ent.Order{Kind: order.KindPackage, Service: "rank_boost", PackageKey: "legend_to_mythic", Snapshot: release(t)}, "boost", "Custom rank boost"},
		{&ent.Order{Kind: order.KindCustom, Service: "other", Snapshot: release(t)}, "boost", "Classic wins"},
		{&ent.Order{Kind: order.KindShop, ShopSnapshot: map[string]any{"product": map[string]any{"title": "Private title", "category": " Diamonds "}}}, "shop", "Diamonds"},
		{&ent.Order{Kind: order.KindAccount, AccountSnapshot: map[string]any{"product": map[string]any{"title": "Listing that names the account"}}}, "account", ""},
	} {
		if kind, name := orders.PublicPurchase(test.row); kind != test.kind || name != test.name {
			t.Fatal("public purchase", kind, name)
		}
	}
}

func TestOrderTitleIsBounded(t *testing.T) {
	t.Parallel()
	row := ent.Order{Kind: order.KindAccount, AccountSnapshot: map[string]any{"product": map[string]any{"title": strings.Repeat("é", 300)}}}
	if got := []rune(orders.OrderTitle(&row)); len(got) != 200 {
		t.Fatalf("title length %d", len(got))
	}
}

func TestSummaryJSONCarriesTitleOnlyWhenNamed(t *testing.T) {
	t.Parallel()
	named, err := json.Marshal(orders.Summary{ID: "o", Title: "514 Diamonds"})
	if err != nil || !strings.Contains(string(named), `"title":"514 Diamonds"`) {
		t.Fatalf("title missing: %s %v", named, err)
	}
	unnamed, err := json.Marshal(orders.Summary{ID: "o"})
	if err != nil || strings.Contains(string(unnamed), `"title"`) {
		t.Fatalf("empty title serialized: %s %v", unnamed, err)
	}
}

func TestStaffNamesAreNeverReadForCustomerLists(t *testing.T) {
	t.Parallel()
	// The Store has no database: a customer page must not query people at all.
	names, err := orders.StaffNamesWithoutStore(false, []*ent.Order{{ID: "o", UserID: "customer"}}, map[string]string{"o": "booster"})
	if err != nil || len(names) != 0 {
		t.Fatalf("customer list read names: %v %v", names, err)
	}
	staff, err := json.Marshal(orders.StaffSummary{CustomerID: "c", AssignedID: "b"})
	if err != nil || strings.Contains(string(staff), "_name") {
		t.Fatalf("empty names serialized: %s %v", staff, err)
	}
	customer, err := json.Marshal(orders.Summary{ID: "o"})
	if err != nil || strings.Contains(string(customer), "staff") || strings.Contains(string(customer), "customer_name") {
		t.Fatalf("customer summary carries staff data: %s %v", customer, err)
	}
}
