//go:build integration

package integration

import (
	"context"
	"encoding/json"
	"fmt"
	"testing"

	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestShopBrowseBatchesReadsAndPreservesDetailParity(t *testing.T) {
	f := nexusCheckoutFixture(t, false)
	base, ctx := f.payment.base, t.Context()
	client := base.auth.client
	release, err := client.ShopProductRelease.Get(ctx, f.product.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	binding, err := client.SupplierBinding.Get(ctx, f.product.CurrentRelease)
	if err != nil {
		t.Fatal(err)
	}
	for i := range 35 {
		id, releaseID := uuid.NewString(), uuid.NewString()
		if _, err = client.ShopProduct.Create().SetID(id).SetGameID(base.game.ID).SetGameName("Synthetic").SetSlug(fmt.Sprintf("batch-%d", i)).SetDraft(release.Data).SetTitle("Synthetic batch").SetState("published").SetCurrentRelease(releaseID).Save(ctx); err != nil {
			t.Fatal(err)
		}
		if _, err = client.ShopProductRelease.Create().SetID(releaseID).SetProductID(id).SetVersion(1).SetData(release.Data).Save(ctx); err != nil {
			t.Fatal(err)
		}
		if _, err = client.SupplierBinding.Create().SetID(releaseID).SetReleaseID(releaseID).SetShopProductID(id).SetData(binding.Data).Save(ctx); err != nil {
			t.Fatal(err)
		}
	}
	queries := 0
	client.Intercept(ent.InterceptFunc(func(next ent.Querier) ent.Querier {
		return ent.QuerierFunc(func(ctx context.Context, query ent.Query) (ent.Value, error) {
			queries++
			return next.Query(ctx, query)
		})
	}))
	page, err := f.shop.Browse(ctx, shop.BrowseInput{Slug: base.game.Slug})
	if err != nil || len(page.Items) != 37 {
		t.Fatal("mixed page", len(page.Items), err)
	}
	if queries > 20 {
		t.Fatal("per-product reads returned", queries)
	}
	t.Logf("37-product mixed page: %d Ent reads", queries)
	for _, product := range page.Items {
		detail, e := f.shop.Published(ctx, base.game.Slug, product.ID)
		if e != nil {
			t.Fatal(e)
		}
		a, e := json.Marshal(product)
		if e != nil {
			t.Fatal(e)
		}
		b, e := json.Marshal(detail)
		if e != nil {
			t.Fatal(e)
		}
		if string(a) != string(b) {
			t.Fatal("browse differs from detail", product.ID)
		}
	}
	if _, err = client.SupplierConnection.UpdateOneID(string(suppliers.NexusSandbox)).SetPurchasesEnabled(false).Save(ctx); err != nil {
		t.Fatal(err)
	}
	page, err = f.shop.Browse(ctx, shop.BrowseInput{Slug: base.game.Slug})
	if err != nil {
		t.Fatal(err)
	}
	for _, product := range page.Items {
		if product.Definition.Supplier != nil && product.SupplierAvailable {
			t.Fatal("cached purchasing permission")
		}
	}
	if _, err = client.ShopProduct.UpdateOneID(f.product.ID).SetState("paused").Save(ctx); err != nil {
		t.Fatal(err)
	}
	page, err = f.shop.Browse(ctx, shop.BrowseInput{Slug: base.game.Slug})
	if err != nil || len(page.Items) != 36 {
		t.Fatal("cached publication", len(page.Items), err)
	}
}
