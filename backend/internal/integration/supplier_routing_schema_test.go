//go:build integration

package integration

import (
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"entgo.io/ent/dialect"
	entsql "entgo.io/ent/dialect/sql"
	"github.com/google/uuid"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/database"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

func TestSupplierRoutingMigrationPreservesLegacyEvidenceAndChecksShape(t *testing.T) {
	db := testDB(t)
	ctx := t.Context()
	migration := runner(t, db)
	if err := migration.Apply(ctx, 53); err != nil {
		t.Fatal(err)
	}
	productID, releaseID := uuid.NewString(), uuid.NewString()
	if _, err := db.ExecContext(ctx, "INSERT INTO shop_products(id,game_id,slug,game_name,version,state,draft,current_release,title,created_at,updated_at) VALUES(?,?,?,'Synthetic game',1,'published',JSON_OBJECT(),?,'Synthetic item',UTC_TIMESTAMP(6),UTC_TIMESTAMP(6))", productID, uuid.NewString(), "routing-fixture", releaseID); err != nil {
		t.Fatal(err)
	}
	if _, err := db.ExecContext(ctx, "INSERT INTO supplier_bindings(id,shop_product_id,release_id,data,created_at) VALUES(?,?,?,JSON_OBJECT('connection','nexus-production','merchant_id','101','offer_id','old-offer'),UTC_TIMESTAMP(6))", releaseID, productID, releaseID); err != nil {
		t.Fatal(err)
	}
	var before string
	if err := db.QueryRowContext(ctx, "SELECT CAST(data AS CHAR) FROM supplier_bindings WHERE id=?", releaseID).Scan(&before); err != nil {
		t.Fatal(err)
	}
	if database.Ready(ctx, db) == nil {
		t.Fatal("old schema accepted by new application")
	}
	if err := migration.Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err != nil {
		t.Fatal("actual migrated startup failed", err)
	}
	var after, mode string
	var plans int
	if err := db.QueryRowContext(ctx, "SELECT CAST(data AS CHAR) FROM supplier_bindings WHERE id=?", releaseID).Scan(&after); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRowContext(ctx, "SELECT sourcing_mode FROM shop_products WHERE id=?", productID).Scan(&mode); err != nil {
		t.Fatal(err)
	}
	if err := db.QueryRowContext(ctx, "SELECT COUNT(*) FROM supplier_routing_plans").Scan(&plans); err != nil || plans != 0 || before != after || mode != "legacy" {
		t.Fatal("migration reinterpreted legacy evidence", err)
	}
	if _, err := db.ExecContext(ctx, "ALTER TABLE supplier_offer_links MODIFY COLUMN merchant_id VARCHAR(20) NOT NULL"); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil || !strings.Contains(err.Error(), "identity capacity") {
		t.Fatal("short merchant identity accepted", err)
	}
	if _, err := db.ExecContext(ctx, "ALTER TABLE supplier_offer_links MODIFY COLUMN merchant_id VARCHAR(64) NOT NULL"); err != nil {
		t.Fatal(err)
	}
	if _, err := db.ExecContext(ctx, "ALTER TABLE supplier_routing_plans MODIFY COLUMN selected_purchase_id VARCHAR(36) NOT NULL"); err != nil {
		t.Fatal(err)
	}
	if err := database.Ready(ctx, db); err == nil || !strings.Contains(err.Error(), "pointer nullability") {
		t.Fatal("non-null unselected pointer accepted", err)
	}
}

func TestSupplierRoutingPersistedIdentityAndIndependentUniqueFences(t *testing.T) {
	db := testDB(t)
	ctx := t.Context()
	if err := runner(t, db).Apply(ctx, 0); err != nil {
		t.Fatal(err)
	}
	client := ent.NewClient(ent.Driver(entsql.OpenDB(dialect.MySQL, db)))
	merchant, shopID := strings.Repeat("a", 64), uuid.NewString()
	createLink := func(source, shop string) error {
		_, err := client.SupplierOfferLink.Create().SetShopProductID(shop).SetConnectionID(string(suppliers.FazerProduction)).SetMerchantID(merchant).SetProductID(source).SetOfferID("86").SetCurrentRevision(uuid.NewString()).SetCreatedBy("synthetic-staff").SetUpdatedBy("synthetic-staff").Save(ctx)
		return err
	}
	if err := createLink("topup:4", shopID); err != nil {
		t.Fatal("full pinned identity not stored", err)
	}
	if err := createLink("topup:4", uuid.NewString()); !ent.IsConstraintError(err) {
		t.Fatal("same source linked twice", err)
	}
	if err := createLink("giftcard:4", shopID); err != nil {
		t.Fatal("product families conflated", err)
	}
	if err := createLink("Topup:4", shopID); err != nil {
		t.Fatal("source identifiers compared case-insensitively", err)
	}
	orderID, contractID := uuid.NewString(), uuid.NewString()
	snapshot := routingPersistenceSnapshot(t)
	createPlan := func(orderID, contractID string) error {
		_, err := client.SupplierRoutingPlan.Create().SetOrderID(orderID).SetContractID(contractID).SetUserID(uuid.NewString()).SetQuoteID(uuid.NewString()).SetData(snapshot).SetInputSecretID(uuid.NewString()).SetNextCheck(time.Now()).Save(ctx)
		return err
	}
	var accepted atomic.Int32
	var wait sync.WaitGroup
	for range 4 {
		wait.Go(func() {
			err := createPlan(orderID, contractID)
			if err == nil {
				accepted.Add(1)
			} else if !ent.IsConstraintError(err) {
				t.Error(err)
			}
		})
	}
	wait.Wait()
	if accepted.Load() != 1 {
		t.Fatal("concurrent obligations crossed unique fence", accepted.Load())
	}
	if err := createPlan(orderID, uuid.NewString()); !ent.IsConstraintError(err) {
		t.Fatal("same order with another contract accepted", err)
	}
	if err := createPlan(uuid.NewString(), contractID); !ent.IsConstraintError(err) {
		t.Fatal("same contract with another order accepted", err)
	}
	if err := createPlan(uuid.NewString(), uuid.NewString()); err != nil {
		t.Fatal("NULL selection incorrectly prevented independent plan", err)
	}
	plans, err := client.SupplierRoutingPlan.Query().All(ctx)
	if err != nil || len(plans) != 2 {
		t.Fatal("independent plans not persisted", err)
	}
	if _, err = client.SupplierRoutingPlan.Create().SetOrderID(uuid.NewString()).SetContractID(uuid.NewString()).SetUserID(uuid.NewString()).SetQuoteID(plans[0].QuoteID).SetData(snapshot).SetInputSecretID(uuid.NewString()).SetNextCheck(time.Now()).Save(ctx); !ent.IsConstraintError(err) {
		t.Fatal("same quote reused for another obligation", err)
	}
	purchaseID := uuid.NewString()
	if _, err = client.SupplierRoutingPlan.UpdateOneID(plans[0].ID).SetSelectedPurchaseID(purchaseID).Save(ctx); err != nil {
		t.Fatal(err)
	}
	if _, err = client.SupplierRoutingPlan.UpdateOneID(plans[1].ID).SetSelectedPurchaseID(purchaseID).Save(ctx); !ent.IsConstraintError(err) {
		t.Fatal("same selected purchase assigned to two plans", err)
	}
}

func routingPersistenceSnapshot(t *testing.T) *suppliers.RoutingSnapshot {
	t.Helper()
	identity := suppliers.ProductIdentity{GameID: uuid.NewString(), Edition: "synthetic", Benefit: "code", Units: "1", Region: "global", Delivery: "code"}
	offer := suppliers.Offer{ID: "code-1", Available: true, Cost: "2", Quantity: suppliers.Quantity{Kind: "one", Min: "1", Max: "1", Step: "1"}}
	binding := suppliers.ListingBinding{Connection: suppliers.FazerProduction, MerchantID: strings.Repeat("a", 64), Product: suppliers.Product{ID: "giftcard:4", Kind: "gift_card", Offers: []suppliers.Offer{offer}}, OfferID: offer.ID}
	candidate := suppliers.RoutingCandidate{LinkID: uuid.NewString(), Revision: 1, Mapping: suppliers.OfferMapping{Identity: identity, Binding: binding}}
	now := time.Now().UTC()
	value := &suppliers.RoutingSnapshot{Version: 1, Identity: identity, Candidates: []suppliers.RoutingCandidate{candidate}, Quantity: "1", MaximumCost: "2", HighestCost: "2", AmountMinor: "230", OriginalMinor: "230", MarkupBPS: 1500, CapturedAt: now,
		Observations: []suppliers.Observation{{CandidateID: candidate.LinkID, Revision: 1, State: suppliers.ObservationAvailable, Quantity: "1", TotalCost: "2", ObservedAt: now, ExpiresAt: now.Add(time.Minute)}}}
	if err := suppliers.ValidateRoutingSnapshot(*value); err != nil {
		t.Fatal("invalid persistence fixture", err)
	}
	return value
}
