//go:build integration

package integration

import (
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierimport"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/identity"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/supply"
)

func TestShopAutomationImportHealthySourceDoesNotWaitForOptionalSource(t *testing.T) {
	f := shopAutomaticFixture(t)
	ctx := t.Context()
	base := f.payment.base
	rule, e := f.shop.SaveAutomationRule(ctx, base.admin, base.game.ID, shop.AutomationRuleInput{Enabled: true, MarkupBPS: 1500, Templates: map[string]string{"diamonds": f.product.ID}})
	if e != nil {
		t.Fatal(e)
	}
	nexus := &supplierReader{merchant: "101", value: suppliers.Catalog{Connection: suppliers.NexusProduction}}
	fazer := &supplierReader{merchant: strings.Repeat("a", 64), value: suppliers.Catalog{Connection: suppliers.FazerProduction}, err: errors.New("synthetic unavailable subscription")}
	library, e := supply.New(base.auth.client, base.auth.service, []supply.CatalogReader{nexus, fazer}, func() time.Time { return time.Unix(base.auth.clock.Load(), 0) })
	if e != nil {
		t.Fatal(e)
	}
	ready, e := library.AutomaticCatalogs(ctx, rule.GameID, rule.Version)
	if e != nil || !ready {
		t.Fatal("healthy Nexus blocked by optional source", e)
	}
	conn, e := base.auth.client.SupplierConnection.Get(ctx, string(suppliers.FazerProduction))
	if e != nil || conn.ActiveImport == "" {
		t.Fatal("optional source refresh not queued", e)
	}
	if ready, e = library.AutomaticCatalogs(ctx, rule.GameID, rule.Version); e != nil || !ready {
		t.Fatal("pending optional refresh blocked healthy source", e)
	}
	if n, countErr := base.auth.client.SupplierImport.Query().Where(supplierimport.ConnectionIDEQ(string(suppliers.FazerProduction))).Count(ctx); countErr != nil || n != 1 {
		t.Fatal("parallel imports created", countErr, n)
	}
	// The failed fetch is retained without blocking the good source or flooding imports.
	if e = library.ImportHandler()(ctx, supplierImportJob(t, conn.ActiveImport)); e != nil {
		t.Fatal(e)
	}
	failed, readErr := base.auth.client.SupplierImport.Get(ctx, conn.ActiveImport)
	if readErr != nil || failed.State != "failed" {
		t.Fatal("failed import not retained", readErr)
	}
	if ready, e = library.AutomaticCatalogs(ctx, rule.GameID, rule.Version); e != nil || !ready {
		t.Fatal("failed optional refresh blocked healthy source", e)
	}
	if n, countErr := base.auth.client.SupplierImport.Query().Where(supplierimport.ConnectionIDEQ(string(suppliers.FazerProduction))).Count(ctx); countErr != nil || n != 1 {
		t.Fatal("failed source tight retry loop", countErr, n)
	}
	nexusConn, e := base.auth.client.SupplierConnection.Get(ctx, string(suppliers.NexusProduction))
	if e != nil {
		t.Fatal(e)
	}
	if _, e = base.auth.client.SupplierImport.UpdateOneID(nexusConn.CurrentImport).SetUpdatedAt(time.Unix(base.auth.clock.Load(), 0).Add(-2 * time.Hour)).Save(ctx); e != nil {
		t.Fatal(e)
	}
	if ready, e = library.AutomaticCatalogs(ctx, rule.GameID, rule.Version); e != nil || ready {
		t.Fatal("no fresh catalog incorrectly ready", e)
	}
	if _, e = base.auth.client.User.UpdateOneID(base.admin.User.ID).SetSuspended(true).Save(ctx); e != nil {
		t.Fatal(e)
	}
	if _, e = library.AutomaticCatalogs(ctx, rule.GameID, rule.Version); !errors.Is(e, identity.ErrForbidden) {
		t.Fatal("revoked author can refresh", e)
	}
	if n, countErr := base.auth.client.SupplierPurchase.Query().Count(ctx); countErr != nil || n != 0 {
		t.Fatal("catalog refresh purchased", countErr, n)
	}
}
