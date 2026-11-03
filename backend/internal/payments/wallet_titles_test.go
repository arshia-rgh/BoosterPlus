package payments

import (
	"encoding/json"
	"strings"
	"testing"
)

func TestWalletActivityTitlesUseOnlyFrozenPublicLabels(t *testing.T) {
	catalog := []byte(`{"configuration":{"services":[{"key":"rank","name":"Rank boost","pricing":{"private":"price-marker"}}],"packages":[{"key":"mythic","service":"rank","name":"Mythic package","variants":[{"key":"solo","name":"Solo queue","amount_minor":"987654","preset_answers":{"login":"secret-marker"}}]}]},"buyer_email":"buyer-marker"}`)
	for _, test := range []struct {
		name, kind, want string
		names            activityNames
	}{
		{"shop", "shop", "MLBB · Diamonds · Global · Quantity 2 · Order 12345678", activityNames{shop: []byte(`{"product":{"title":"Diamonds","supplier":{"private":"supplier-marker"}},"variant":{"label":"Global","unit_amount_minor":"987654"},"quantity":2,"recipient":{"password":"secret-marker"}}`)}},
		{"supplier decimal quantity", "shop", "MLBB · Game credits · Global · Quantity 12.5 · Order 12345678", activityNames{shop: []byte(`{"product":{"title":"Game credits"},"variant":{"label":"Global"},"quantity":1,"supplier_quantity":"12.5"}`)}},
		{"invalid historical supplier quantity", "shop", "MLBB · Game credits · Order 12345678", activityNames{shop: []byte(`{"product":{"title":"Game credits"},"quantity":1,"supplier_quantity":"private-marker"}`)}},
		{"account", "account", "MLBB · Collector account · Order 12345678", activityNames{account: []byte(`{"product":{"title":"Collector account","amount_minor":"987654"},"credentials":"secret-marker","seller":"seller-marker"}`)}},
		{"custom", "custom", "MLBB · Rank boost · Order 12345678", activityNames{service: "rank", catalog: catalog}},
		{"package", "package", "MLBB · Rank boost · Mythic package · Solo queue · Order 12345678", activityNames{service: "rank", packageKey: "mythic", variantKey: "solo", catalog: catalog}},
		{"unrelated package", "package", "MLBB · Rank boost · Order 12345678", activityNames{service: "rank", packageKey: "other", variantKey: "solo", catalog: catalog}},
		{"legacy missing snapshot", "shop", "MLBB · Shop purchase · Order 12345678", activityNames{}},
		{"legacy invalid snapshot", "account", "MLBB · Game account · Order 12345678", activityNames{account: []byte(`{"product":`)}},
	} {
		t.Run(test.name, func(t *testing.T) {
			row := activityRow{entry: WalletEntry{Kind: "purchase"}, order: "12345678-1234-1234-1234-123456789012", game: "MLBB", orderKind: test.kind, orderNames: test.names}
			for _, admin := range []bool{false, true} {
				if got := row.view(admin).Source.Title; got != test.want {
					t.Fatalf("title = %q, want %q", got, test.want)
				}
				row.entry.Kind = "refund"
				if got := row.view(admin).Source.Title; got != test.want {
					t.Fatalf("refund lost immutable purchase title: %q", got)
				}
			}
		})
	}
	row := activityRow{entry: WalletEntry{Kind: "booster_earnings", ReferenceID: "assignment"}, boosterOrder: "12345678-1234-1234-1234-123456789012", boosterGame: "MLBB", boosterNames: activityNames{service: "rank", catalog: catalog}, person: WalletPerson{Portal: "booster", Email: "own-person-marker"}, actor: "staff-marker", reason: "reason-marker"}
	entry := row.view(false)
	if entry.Source.Title != "MLBB · Boost earnings · Rank boost · Order 12345678" || entry.Source.Href != "/booster/earnings/assignment" {
		t.Fatal("booster source lost its own service or reference", entry.Source)
	}
	raw, err := json.Marshal(entry)
	if err != nil {
		t.Fatal(err)
	}
	for _, private := range []string{"price-marker", "987654", "secret-marker", "buyer-marker", "own-person-marker", "staff-marker", "reason-marker", "Mythic package", "Solo queue"} {
		if strings.Contains(string(raw), private) {
			t.Fatalf("booster wallet disclosed unrelated data %q", private)
		}
	}
	row = activityRow{entry: WalletEntry{Kind: "seller_proceeds"}, sellerGame: "MLBB", submission: "abcdef12-1234-1234-1234-123456789012", sellerOffer: "offer"}
	if got := row.view(false).Source; got.Title != "MLBB · Account sale · Submission abcdef12" || got.Href != "/sell/"+row.submission {
		t.Fatal("seller source lost its original submission reference", got)
	}
}
