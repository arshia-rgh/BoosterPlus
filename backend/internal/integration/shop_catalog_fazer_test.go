//go:build integration

package integration

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/fazercards"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// catalogOnlyFazer reads synthetic FazerCards quotes. Catalog automation must
// never create or read orders, so both operations fail.
type catalogOnlyFazer struct{ *routingQuoteProvider }

var errCatalogPurchase = errors.New("catalog automation must not purchase")

func (catalogOnlyFazer) CreateAuthorized(context.Context, fazercards.PreparedCreate, func(context.Context) error) (fazercards.CreateOutcome, error) {
	return fazercards.CreateOutcome{}, errCatalogPurchase
}

func (catalogOnlyFazer) Order(context.Context, string) (fazercards.OrderEvidence, error) {
	return fazercards.OrderEvidence{}, errCatalogPurchase
}

const catalogFazerMerchant = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"

// fazerMLBBProduct builds a reviewed-shape FazerCards MLBB top-up (as imported).
func fazerMLBBProduct(category, offer, name string, cost suppliers.Decimal, note string) suppliers.Product {
	key := func(parts ...string) string {
		raw, err := json.Marshal(parts)
		if err != nil {
			return ""
		}
		digest := sha256.Sum256(raw)
		return "fzr:" + hex.EncodeToString(digest[:])
	}
	fields := []suppliers.Field{{ID: "player_id", Label: "Player ID", Kind: "text", Options: []suppliers.Option{}}, {ID: "server_id", Label: "Server ID", Kind: "text", Options: []suppliers.Option{}}}
	return suppliers.Product{ID: key("topup", category, offer), GameID: key("topup", category), CategoryID: key("topup", category), Name: name, Kind: "topup", Description: note, Source: &suppliers.SourceEvidence{Family: "topup", CategoryID: category, OfferID: offer, Fields: []json.RawMessage{json.RawMessage(`{"key":"player_id","label":"Player ID","type":"text"}`), json.RawMessage(`{"key":"server_id","label":"Server ID","type":"text"}`)}}, Offers: []suppliers.Offer{{ID: offer, Cost: cost, Available: true, SuggestedDelivery: "id", Instruction: note, Quantity: suppliers.Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}, Fields: fields}}}
}

const fazerIndonesiaNote = "Region: ID\nMobile Legends top-up.\nEnter your Player ID and Server ID before placing the order.\nDiamonds are delivered directly to your account after the order is placed."

const fazerGlobalNote = "Region: Global\nMobile Legends top-up.\nNot available for Indonesia and BR regions.\n\nThe following packs are not available for MY/SG/PH/ID/RU regions:\n78+8, 156+16, 234+23, 625+81, 1860+335, 3099+589, 4649+883, 7740+1548 Diamonds, Weekly Pass.\n\nFirst Top-Up Bonus:\n50+5 → 50+50\n150+15 → 150+150\n250+25 → 250+250\n500+65 → 500+500"

// importFazer replaces the FazerCards catalog with products. The connection is
// purchase-enabled only so its offers count as eligible sources; the reader
// fails any order operation.
func (f *automaticProcessFixture) importFazer(t *testing.T, products ...suppliers.Product) {
	t.Helper()
	ctx, base := t.Context(), f.payment.base
	client := base.auth.client
	if f.fazer == nil {
		f.fazer = &routingQuoteProvider{purchaseProvider: &purchaseProvider{connection: suppliers.FazerProduction, merchant: catalogFazerMerchant}, quotes: map[string]suppliers.Quote{}}
		if err := f.worker.AddNativeFazer(catalogOnlyFazer{f.fazer}, true); err != nil {
			t.Fatal(err)
		}
		if _, err := client.SupplierConnection.Create().SetID(string(suppliers.FazerProduction)).SetMerchantID(catalogFazerMerchant).SetPurchasesEnabled(true).Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	run, err := client.SupplierImport.Create().SetConnectionID(string(suppliers.FazerProduction)).SetMerchantID(catalogFazerMerchant).SetCreatedBy(base.admin.User.ID).SetAuthVersion(base.admin.User.AuthVersion).SetState("complete").SetCreatedAt(base.now()).SetUpdatedAt(base.now()).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for _, product := range products {
		if _, err = client.SupplierItem.Create().SetImportID(run.ID).SetConnectionID(string(suppliers.FazerProduction)).SetProductID(product.ID).SetGameID(product.GameID).SetCategoryID(product.CategoryID).SetTitle(product.Name).SetData(&product).SetCreatedAt(base.now()).Save(ctx); err != nil {
			t.Fatal(err)
		}
		for _, offer := range product.Offers {
			f.fazer.quotes[product.ID+"/"+offer.ID] = suppliers.Quote{Connection: suppliers.FazerProduction, MerchantID: catalogFazerMerchant, Product: product, Offer: offer, Quantity: "1", TotalCost: offer.Cost}
		}
	}
	if _, err = client.SupplierConnection.UpdateOneID(string(suppliers.FazerProduction)).SetCurrentImport(run.ID).AddVersion(1).Save(ctx); err != nil {
		t.Fatal(err)
	}
}
