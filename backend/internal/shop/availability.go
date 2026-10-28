package shop

import (
	"entgo.io/ent/dialect/sql"
	"entgo.io/ent/dialect/sql/sqljson"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/catalogrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/game"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproduct"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproductrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopstock"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierconnection"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpricereview"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// purchasableProduct applies release-backed availability before list pagination.
// A private draft, paused game or obsolete stock projection never counts as an offer.
func (s *Store) purchasableProduct(product *sql.Selector, shared []string) *sql.Predicate {
	stock := sql.Table(shopstock.Table).As("available_stock")
	inventory := sql.Select(stock.C(shopstock.FieldProductID)).From(stock).Where(sql.And(
		sql.EQ(stock.C(shopstock.FieldEnabled), true),
		sql.ColumnsEQ(stock.C(shopstock.FieldReleaseID), product.C(shopproduct.FieldCurrentRelease)),
		sql.ExprP("`available_stock`.`total` - `available_stock`.`reserved` - `available_stock`.`committed` >= `available_stock`.`min_quantity` AND `available_stock`.`min_quantity` > 0"),
	))
	games := sql.Table(game.Table).As("available_game")
	released := sql.Table(catalogrelease.Table).As("available_catalog")
	enabled := sql.Select(games.C(game.FieldID)).From(games).Join(released).On(games.C(game.FieldCurrentRelease), released.C(catalogrelease.FieldID)).Where(sql.And(
		sql.EQ(games.C(game.FieldPublished), true), sql.EQ(games.C(game.FieldPaused), false), sql.EQ(games.C(game.FieldArchived), false),
		sqljson.ValueContains(released.C(catalogrelease.FieldConfiguration), map[string]string{"service": "shop", "state": "active"}, sqljson.Path("discovery", "capabilities")),
	))
	sharedBinding := sql.Table(supplierroutingbinding.Table).As("available_shared_conflict")
	hasShared := sql.Exists(sql.Select(sharedBinding.C(supplierroutingbinding.FieldID)).From(sharedBinding).Where(sql.ColumnsEQ(sharedBinding.C(supplierroutingbinding.FieldID), product.C(shopproduct.FieldCurrentRelease))))
	legacyBinding := sql.Table(supplierbinding.Table).As("available_legacy_conflict")
	hasLegacy := sql.Exists(sql.Select(legacyBinding.C(supplierbinding.FieldID)).From(legacyBinding).Where(sql.ColumnsEQ(legacyBinding.C(supplierbinding.FieldID), product.C(shopproduct.FieldCurrentRelease))))
	manualRelease := sql.Table(shopproductrelease.Table).As("available_manual_release")
	manual := sql.Exists(sql.Select(manualRelease.C(shopproductrelease.FieldID)).From(manualRelease).Where(sql.And(sql.ColumnsEQ(manualRelease.C(shopproductrelease.FieldID), product.C(shopproduct.FieldCurrentRelease)), sql.ColumnsEQ(manualRelease.C(shopproductrelease.FieldProductID), product.C(shopproduct.FieldID)), sql.Or(sql.Not(sqljson.HasKey(manualRelease.C(shopproductrelease.FieldData), sqljson.Path("supplier"))), sqljson.ValueIsNull(manualRelease.C(shopproductrelease.FieldData), sqljson.Path("supplier"))))))
	availability := sql.And(sql.In(product.C(shopproduct.FieldID), inventory), manual, sql.Not(hasShared), sql.Not(hasLegacy))
	if len(shared) > 0 {
		ids := make([]any, len(shared))
		for i, id := range shared {
			ids[i] = id
		}
		availability = sql.Or(availability, sql.In(product.C(shopproduct.FieldID), ids...))
	}
	if s.supplier != nil {
		for _, id := range []suppliers.Connection{suppliers.NexusSandbox, suppliers.NexusProduction} {
			merchant := s.supplier.ConfiguredMerchant(id)
			if !s.supplier.CanPurchase(id, merchant) {
				continue
			}
			binding := sql.Table(supplierbinding.Table).As("available_binding")
			connection := sql.Table(supplierconnection.Table).As("available_connection")
			releases := sql.Select(binding.C(supplierbinding.FieldID)).From(binding).Where(sql.And(
				sqljson.ValueEQ(binding.C(supplierbinding.FieldData), string(id), sqljson.Path("connection")),
				sql.Exists(sql.Select(connection.C(supplierconnection.FieldID)).From(connection).Where(sql.And(sql.EQ(connection.C(supplierconnection.FieldID), string(id)), sql.EQ(connection.C(supplierconnection.FieldMerchantID), merchant), sql.EQ(connection.C(supplierconnection.FieldPurchasesEnabled), true)))),
				sqljson.ValueEQ(binding.C(supplierbinding.FieldData), merchant, sqljson.Path("merchant_id")), sql.ColumnsEQ(binding.C(supplierbinding.FieldShopProductID), product.C(shopproduct.FieldID))))
			review := sql.Table(supplierpricereview.Table).As("availability_review")
			held := sql.Select(review.C(supplierpricereview.FieldID)).From(review).Where(sql.And(sql.ColumnsEQ(review.C(supplierpricereview.FieldReleaseID), product.C(shopproduct.FieldCurrentRelease)), sqljson.ValueNEQ(review.C(supplierpricereview.FieldAutomation), "", sqljson.Path("hold"))))
			availability = sql.Or(availability, sql.And(sql.In(product.C(shopproduct.FieldCurrentRelease), releases), sql.Not(hasShared), sql.NotIn(product.C(shopproduct.FieldID), held)))
		}
	}
	return sql.And(sql.EQ(product.C(shopproduct.FieldState), "published"), availability, sql.In(product.C(shopproduct.FieldGameID), enabled))
}
