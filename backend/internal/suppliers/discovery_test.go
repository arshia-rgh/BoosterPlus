package suppliers

import (
	"testing"
)

func TestDiscoveryPinsExactOrderAndNamespacedCategories(t *testing.T) {
	value := CatalogDiscovery{Version: 1, Connection: FazerProduction, Categories: []DiscoveryCategory{{Key: "topup:1", NativeID: "1", Family: "topup", Name: "Same name"}, {Key: "code:1", NativeID: "1", Family: "gift_card", Name: "Same name"}}}
	before, err := DiscoveryDigest(value)
	if err != nil {
		t.Fatal(err)
	}
	value.Categories[0], value.Categories[1] = value.Categories[1], value.Categories[0]
	if after, e := DiscoveryDigest(value); e != nil || before == after {
		t.Fatal("cursor sequence not pinned", e)
	}
	value.Categories[1].Family = "gift_card"
	if _, err = DiscoveryDigest(value); err == nil {
		t.Fatal("duplicate native category accepted")
	}
}
