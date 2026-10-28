//go:build integration

package integration

import (
	"errors"
	"testing"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/game"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func shopAutomaticFixture(t *testing.T) checkoutFixture {
	t.Helper()
	return nexusCheckoutFixtureConnection(t, false, func(f *paymentFixture) {
		ctx := t.Context()
		seed, e := f.base.auth.client.Game.Query().Where(game.SlugEQ("mobile-legends")).Only(ctx)
		if e != nil {
			t.Fatal(e)
		}
		if _, e = f.base.auth.client.Game.UpdateOne(seed).SetSlug("seed-mobile-legends").Save(ctx); e != nil {
			t.Fatal(e)
		}
		if _, e = f.base.auth.client.Game.UpdateOneID(f.base.game.ID).SetSlug("mobile-legends").Save(ctx); e != nil {
			t.Fatal(e)
		}
		f.base.game.Slug = "mobile-legends"
	}, func(p *suppliers.Product) {
		p.ID, p.GameID, p.CategoryID, p.Name, p.Description = "mlbb:diamonds-global:86", "mlbb", "mlbb:diamonds-global", "86 Diamonds", ""
		p.Offers[0].Fields = []suppliers.Field{{ID: "playerId", Label: "Player ID", Kind: "text", Required: true, Options: []suppliers.Option{}}, {ID: "server", Label: "ZoneId", Kind: "text", Required: true, Options: []suppliers.Option{}}}
		p.Offers[0].SuggestedDelivery = "id"
	}, suppliers.NexusProduction)
}

func TestShopAutomationRuleAuthorityTemplatesAndVersions(t *testing.T) {
	f := shopAutomaticFixture(t)
	ctx := t.Context()
	base := f.payment.base
	input := shop.AutomationRuleInput{Enabled: true, MarkupBPS: 1500, Templates: map[string]string{"diamonds": f.product.ID}}
	if _, e := f.shop.SaveAutomationRule(ctx, base.buyer, base.game.ID, input); !errors.Is(e, identity.ErrForbidden) {
		t.Fatal("customer acquired publication authority", e)
	}
	saved, e := f.shop.SaveAutomationRule(ctx, base.admin, base.game.ID, input)
	if e != nil || saved.Version != 1 || !saved.Enabled || saved.TemplateTitles["diamonds"] == "" {
		t.Fatal("rule save", e)
	}
	if _, e = f.shop.SaveAutomationRule(ctx, base.admin, base.game.ID, input); !errors.Is(e, shop.ErrConflict) {
		t.Fatal("stale save", e)
	}
	input.Version = saved.Version
	input.Templates = map[string]string{"weekly_pass": f.product.ID}
	if _, e = f.shop.SaveAutomationRule(ctx, base.admin, base.game.ID, input); e == nil {
		t.Fatal("wrong benefit template accepted")
	}
	if _, e = base.auth.client.ShopProduct.UpdateOneID(f.product.ID).SetState("paused").Save(ctx); e != nil {
		t.Fatal(e)
	}
	input.Templates = map[string]string{"diamonds": f.product.ID}
	input.Enabled = false
	saved, e = f.shop.SaveAutomationRule(ctx, base.admin, base.game.ID, input)
	if e != nil || saved.Enabled {
		t.Fatal("pause rule", e)
	}
	if e = f.shop.RequestShopAutomation(ctx, base.admin, base.game.ID, saved.Version); !errors.Is(e, shop.ErrConflict) {
		t.Fatal("disabled rule queued", e)
	}
	input.Version = saved.Version
	input.Enabled = true
	if _, e = f.shop.SaveAutomationRule(ctx, base.admin, base.game.ID, input); e == nil {
		t.Fatal("paused template enabled automation")
	}
	if n, e := base.auth.client.SupplierPurchase.Query().Count(ctx); e != nil || n != 0 {
		t.Fatal("configuration purchased", e, n)
	}
}

func TestShopAutomationMigrationReadinessAndIdentityFence(t *testing.T) {
	db := testDB(t)
	r := runner(t, db)
	ctx := t.Context()
	if e := r.Apply(ctx, 54); e != nil {
		t.Fatal(e)
	}
	if e := database.Ready(ctx, db); e == nil {
		t.Fatal("old schema accepted")
	}
	if e := r.Apply(ctx, 0); e != nil {
		t.Fatal(e)
	}
	if e := database.Ready(ctx, db); e != nil {
		t.Fatal(e)
	}
	if _, e := db.ExecContext(ctx, "ALTER TABLE shop_automation_products DROP INDEX shop_automation_product_listing"); e != nil {
		t.Fatal(e)
	}
	if e := database.Ready(ctx, db); e == nil {
		t.Fatal("missing permanent listing fence accepted")
	}
	if e := r.Down(ctx, 1); e == nil {
		t.Fatal("automatic identity history destructively removed")
	}
}
