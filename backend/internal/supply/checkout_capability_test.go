package supply

import (
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestFazerPurchaseCapabilityRequiresQualifiedTopupBinding(t *testing.T) {
	pin := strings.Repeat("a", 64)
	// #nosec G101 -- Synthetic fixture credential; this capability test makes no network requests.
	native, err := fazercards.NewPurchaseClient(fazercards.Config{APIKey: "fc_synthetic_test_key", ExpectedAccountPin: pin})
	if err != nil {
		t.Fatal(err)
	}
	purchaser := &Purchaser{}
	if err = purchaser.AddNativeFazer(native, false); err != nil {
		t.Fatal(err)
	}
	binding := func() *suppliers.ListingBinding {
		return &suppliers.ListingBinding{Connection: suppliers.FazerProduction, MerchantID: pin, OfferID: "86_diamonds", Product: suppliers.Product{ID: "native-product", Kind: "topup", Source: &suppliers.SourceEvidence{Family: "topup", CategoryID: "mobile_legends_brazil", OfferID: "86_diamonds"}, Offers: []suppliers.Offer{{ID: "86_diamonds", SuggestedDelivery: "id", Quantity: suppliers.Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}, Fields: []suppliers.Field{{ID: "player_id", Label: "Player ID", Kind: "text", Required: true}}}}}}
	}
	if purchaser.CanPurchaseProduct(binding()) {
		t.Fatal("catalog-only adapter enabled spending")
	}
	purchaser.fazerEnabled = true
	if !purchaser.CanPurchaseProduct(binding()) || purchaser.enabled {
		t.Fatal("native opt-in was coupled to Nexus capability")
	}
	for _, tt := range []struct {
		name string
		edit func(*suppliers.ListingBinding)
	}{
		{"merchant", func(b *suppliers.ListingBinding) { b.MerchantID = strings.Repeat("b", 64) }},
		{"native identity absent", func(b *suppliers.ListingBinding) { b.Product.Source = nil }},
		{"gift card", func(b *suppliers.ListingBinding) {
			b.Product.Source.Family = "gift_card"
			b.Product.Kind = "gift_card"
			b.Product.Offers[0].SuggestedDelivery = "code"
		}},
		{"code delivery", func(b *suppliers.ListingBinding) { b.Product.Offers[0].SuggestedDelivery = "code" }},
		{"wrong offer", func(b *suppliers.ListingBinding) { b.OfferID = "another" }},
		{"pending conditions", func(b *suppliers.ListingBinding) { b.Product.ReviewIssues = []string{"conditions_not_reviewed"} }},
		{"pending fields", func(b *suppliers.ListingBinding) {
			b.Product.Offers[0].ReviewIssues = []string{"input_semantics_need_review"}
		}},
		{"interactive", func(b *suppliers.ListingBinding) { b.Product.Offers[0].GooglePrompt = true }},
		{"credential", func(b *suppliers.ListingBinding) { b.Product.Offers[0].Fields[0].Secret = true }},
		{"quantity", func(b *suppliers.ListingBinding) { b.Product.Offers[0].Quantity.Max = "2" }},
	} {
		t.Run(tt.name, func(t *testing.T) {
			value := binding()
			tt.edit(value)
			if purchaser.CanPurchaseProduct(value) {
				t.Fatal("unqualified product gained purchasing capability")
			}
		})
	}
	if purchaser.CanPurchaseProduct(nil) {
		t.Fatal("nil binding accepted")
	}
	purchaser.fazerEnabled = false
	if !purchaser.MerchantConfigured(suppliers.FazerProduction, pin) || purchaser.fazer == nil {
		t.Fatal("pause disabled read-only reconciliation")
	}
}

func TestConnectionViewDoesNotImplyRuntimePurchaseCapability(t *testing.T) {
	store := &Store{purchaseAllowed: map[suppliers.Connection]bool{suppliers.NexusProduction: true}}
	row := &ent.SupplierConnection{ID: string(suppliers.FazerProduction), PurchasesEnabled: true}
	if store.connectionView(row, true).PurchaseAllowed {
		t.Fatal("saved switch bypassed process opt-in")
	}
	store.purchaseAllowed[suppliers.FazerProduction] = true
	if !store.connectionView(row, true).PurchaseAllowed || store.connectionView(row, false).PurchaseAllowed {
		t.Fatal("runtime capability did not require configured connection")
	}
}
