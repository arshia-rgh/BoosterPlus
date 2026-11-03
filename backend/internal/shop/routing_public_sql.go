package shop

import (
	"entgo.io/ent/dialect/sql"
	"entgo.io/ent/dialect/sql/sqljson"

	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproduct"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproductrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// visibleSupplierProduct applies immutable release ownership and configured
// merchant visibility before pagination. Dual bindings are never interpreted
// as either a manual product or a usable supplier release.
func (s *Store) visibleSupplierProduct(product *sql.Selector) *sql.Predicate {
	legacy := sql.Table(supplierbinding.Table)
	shared := sql.Table(supplierroutingbinding.Table)
	allLegacy := sql.Select(legacy.C(supplierbinding.FieldID)).From(legacy)
	allShared := sql.Select(shared.C(supplierroutingbinding.FieldID)).From(shared)
	noLegacy := sql.NotIn(product.C(shopproduct.FieldCurrentRelease), allLegacy)
	noShared := sql.NotIn(product.C(shopproduct.FieldCurrentRelease), allShared)
	release := sql.Table(shopproductrelease.Table).As("manual_source_release")
	manual := sql.Select(release.C(shopproductrelease.FieldID)).From(release).Where(sql.And(
		sql.ColumnsEQ(release.C(shopproductrelease.FieldProductID), product.C(shopproduct.FieldID)),
		sql.Or(sql.Not(sqljson.HasKey(release.C(shopproductrelease.FieldData), sqljson.Path("supplier"))), sqljson.ValueIsNull(release.C(shopproductrelease.FieldData), sqljson.Path("supplier"))),
	))
	legacyAllowed, sharedAllowed := s.visibleMerchants(legacy, shared)
	currentLegacy := sql.Select(legacy.C(supplierbinding.FieldID)).From(legacy).Where(sql.And(legacyAllowed, sql.ColumnsEQ(legacy.C(supplierbinding.FieldShopProductID), product.C(shopproduct.FieldID)), sql.ColumnsEQ(legacy.C(supplierbinding.FieldReleaseID), product.C(shopproduct.FieldCurrentRelease))))
	currentShared := sql.Select(shared.C(supplierroutingbinding.FieldID)).From(shared).Where(sql.And(sharedAllowed, sql.ColumnsEQ(shared.C(supplierroutingbinding.FieldShopProductID), product.C(shopproduct.FieldID)), sql.ColumnsEQ(shared.C(supplierroutingbinding.FieldReleaseID), product.C(shopproduct.FieldCurrentRelease))))
	return sql.Or(sql.And(noLegacy, noShared, sql.In(product.C(shopproduct.FieldCurrentRelease), manual)), sql.And(noShared, sql.In(product.C(shopproduct.FieldCurrentRelease), currentLegacy)), sql.And(noLegacy, sql.In(product.C(shopproduct.FieldCurrentRelease), currentShared)))
}

// visibleMerchants is the same configured-account predicate for browsing and figures.
func (s *Store) visibleMerchants(legacy, shared *sql.SelectTable) (*sql.Predicate, *sql.Predicate) {
	legacyAllowed, sharedAllowed := []*sql.Predicate{sql.ExprP("FALSE")}, []*sql.Predicate{sql.ExprP("FALSE")}
	if s.supplier != nil {
		for _, id := range []suppliers.Connection{suppliers.NexusSandbox, suppliers.NexusProduction, suppliers.FazerProduction} {
			merchant := s.supplier.ConfiguredMerchant(id)
			if merchant == "" {
				continue
			}
			if id != suppliers.FazerProduction {
				legacyAllowed = append(legacyAllowed, sql.And(sqljson.ValueEQ(legacy.C(supplierbinding.FieldData), string(id), sqljson.Path("connection")), sqljson.ValueEQ(legacy.C(supplierbinding.FieldData), merchant, sqljson.Path("merchant_id"))))
			}
			sharedAllowed = append(sharedAllowed, sharedCandidatePredicate(shared.C(supplierroutingbinding.FieldData), id, merchant))
		}
	}
	return sql.Or(legacyAllowed...), sql.Or(sharedAllowed...)
}

func sharedCandidatePredicate(column string, connection suppliers.Connection, merchant string) *sql.Predicate {
	// JSON_CONTAINS binds both fields inside the same candidate's mapping;
	// separate wildcard comparisons could combine identities from two sources.
	return sqljson.ValueContains(column, map[string]any{"mapping": map[string]any{"binding": map[string]string{"connection": string(connection), "merchant_id": merchant}}}, sqljson.Path("candidates"))
}
