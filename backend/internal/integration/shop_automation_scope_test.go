//go:build integration

package integration

import (
	"fmt"
	"strings"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// Unrelated products sort before all eligible rows. Batches bound fixture
// memory and each SQL insert; all data exists only in the disposable test DB.
func automationLargeUnrelatedImport(t *testing.T, f *automaticProcessFixture, connection suppliers.Connection, merchant string) *ent.SupplierImport {
	t.Helper()
	ctx, base := t.Context(), f.payment.base
	client := base.auth.client
	run, err := client.SupplierImport.Create().SetConnectionID(string(connection)).SetMerchantID(merchant).SetCreatedBy(base.admin.User.ID).SetAuthVersion(base.admin.User.AuthVersion).SetState("complete").SetProductCount(10005).SetCreatedAt(base.now()).SetUpdatedAt(base.now()).Save(ctx)
	if err != nil {
		t.Fatal(err)
	}
	for start := 0; start < 10005; start += 250 {
		batch := make([]*ent.SupplierItemCreate, 0, 250)
		for i := start; i < min(start+250, 10005); i++ {
			product := suppliers.Product{ID: fmt.Sprintf("unrelated:%05d", i), GameID: "unrelated-game", CategoryID: "unrelated-category", Name: "Unrelated catalog item", Offers: []suppliers.Offer{}}
			if connection == suppliers.FazerProduction {
				// Underscores in the native game prefix must be literal, not SQL
				// LIKE wildcards that let this unrelated category consume the cap.
				product.Source = &suppliers.SourceEvidence{Family: "topup", CategoryID: "mobileXlegendsXunrelated", OfferID: product.ID}
			}
			batch = append(batch, client.SupplierItem.Create().SetID(fmt.Sprintf("00000000-0000-4000-8000-%012d", i)).SetImportID(run.ID).SetConnectionID(string(connection)).SetProductID(product.ID).SetGameID(product.GameID).SetCategoryID(product.CategoryID).SetTitle(product.Name).SetData(&product).SetCreatedAt(base.now()))
		}
		if err = client.SupplierItem.CreateBulk(batch...).Exec(ctx); err != nil {
			t.Fatal(err)
		}
	}
	return run
}

func automationLateItem(t *testing.T, f *automaticProcessFixture, run *ent.SupplierImport, id, connection, productID, gameID string, product suppliers.Product) {
	t.Helper()
	base := f.payment.base
	if _, err := base.auth.client.SupplierItem.Create().SetID(id).SetImportID(run.ID).SetConnectionID(connection).SetProductID(productID).SetGameID(gameID).SetCategoryID(product.CategoryID).SetTitle(product.Name).SetData(&product).SetCreatedAt(base.now()).Save(t.Context()); err != nil {
		t.Fatal(err)
	}
}

func TestShopAutomaticProcessorScopesLargeNexusImportBeforeLimit(t *testing.T) {
	f := automaticProcess(t)
	ctx, client := t.Context(), f.payment.base.auth.client
	run := automationLargeUnrelatedImport(t, f, suppliers.NexusProduction, "101")
	original := f.provider.quote.Product
	second := cloneAutomaticProduct(t, original)
	second.ID, second.Name, second.Offers[0].Cost = "mlbb:diamonds-global:172", "172 Diamonds", "2"
	for i, product := range []suppliers.Product{original, second} {
		automationLateItem(t, f, run, fmt.Sprintf("ffffffff-ffff-4fff-8fff-%012d", i), string(suppliers.NexusProduction), product.ID, "mlbb", product)
		f.reader.quotes[product.ID+"/default"] = suppliers.Quote{Connection: suppliers.NexusProduction, MerchantID: "101", Product: product, Offer: product.Offers[0], Quantity: "1", TotalCost: product.Offers[0].Cost}
	}
	// SQL scoping does not replace exact imported-row identity validation.
	automationLateItem(t, f, run, "ffffffff-ffff-4fff-8fff-000000000002", string(suppliers.NexusProduction), "corrupt-product-id", "mlbb", original)
	automationLateItem(t, f, run, "ffffffff-ffff-4fff-8fff-000000000003", string(suppliers.FazerProduction), "wrong-connection", "mlbb", original)
	if _, err := client.SupplierConnection.UpdateOneID(string(suppliers.NexusProduction)).SetCurrentImport(run.ID).AddVersion(1).Save(ctx); err != nil {
		t.Fatal(err)
	}
	// The separate Nexus job keeps the staff listing current; the second
	// Nexus product is never published automatically.
	counts := f.runNexus(t)
	if counts["updated"] != 1 || counts["published"] != 0 || counts["exceptions"] != 0 {
		t.Fatal("unrelated catalog prevented exact MLBB maintenance", counts)
	}
	registry, err := client.ShopPublicIdentity.Query().All(ctx)
	if err != nil || len(registry) != 1 {
		t.Fatal("wrong scoped identities published", err)
	}
	for _, item := range registry {
		public, readErr := f.shop.Published(ctx, f.payment.base.game.Slug, item.ShopProductID)
		if readErr != nil || !public.SupplierAvailable || public.Definition.Asset != f.product.Definition.Asset {
			t.Fatal("scoped product lost availability or template", readErr)
		}
		want := "230"
		if item.ShopProductID == f.product.ID {
			want = "1234"
		}
		if public.Definition.Variants[0].UnitAmountMinor != want {
			t.Fatal("scoping changed markup or existing override")
		}
	}
	if count, countErr := client.SupplierPurchase.Query().Count(ctx); countErr != nil || count != 0 || f.reader.calls.Load() != 0 {
		t.Fatal("catalog scope created a purchase", countErr)
	}
}

func TestShopAutomaticProcessorScopesLargeFazerNativeCategoryBeforeLimit(t *testing.T) {
	f := automaticProcess(t)
	ctx, client := t.Context(), f.payment.base.auth.client
	merchant := strings.Repeat("a", 64)
	reader := &purchaseProvider{connection: suppliers.FazerProduction, merchant: merchant}
	if err := f.worker.AddReadOnlyQuotes(reader); err != nil {
		t.Fatal(err)
	}
	if _, err := client.SupplierConnection.Create().SetID(string(suppliers.FazerProduction)).SetMerchantID(merchant).Save(ctx); err != nil {
		t.Fatal(err)
	}
	run := automationLargeUnrelatedImport(t, f, suppliers.FazerProduction, merchant)
	unknown := suppliers.Product{ID: "unreviewed-mlbb", GameID: "opaque-native-game", CategoryID: "opaque-native-category", Name: "Unreviewed MLBB item", Source: &suppliers.SourceEvidence{Family: "topup", CategoryID: "mobile_legends_unconfirmed", OfferID: "unknown"}, Offers: []suppliers.Offer{{ID: "unknown", Cost: "1", Available: true, Quantity: suppliers.Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}}}}
	automationLateItem(t, f, run, "ffffffff-ffff-4fff-8fff-000000000000", string(suppliers.FazerProduction), unknown.ID, unknown.GameID, unknown)
	if _, err := client.SupplierConnection.UpdateOneID(string(suppliers.FazerProduction)).SetCurrentImport(run.ID).AddVersion(1).Save(ctx); err != nil {
		t.Fatal(err)
	}
	counts := f.run(t)
	if counts["published"] != 0 || counts["exceptions"] != 1 {
		t.Fatal("native category scoping hid unknown MLBB review", counts)
	}
	// Only the staff Nexus listing's own claim exists.
	if count, err := client.ShopPublicIdentity.Query().Count(ctx); err != nil || count != 1 {
		t.Fatal("unknown native offer was published", err)
	}
	if count, err := client.SupplierPurchase.Query().Count(ctx); err != nil || count != 0 || f.reader.calls.Load() != 0 || reader.calls.Load() != 0 {
		t.Fatal("scoped catalog processing purchased", err)
	}
}
