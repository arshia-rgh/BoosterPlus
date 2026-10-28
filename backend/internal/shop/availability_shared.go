package shop

import (
	"context"

	"entgo.io/ent/dialect/sql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproduct"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproductrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpricereview"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingbinding"
)

// availableSharedIDs applies the same immutable publication, observation and
// source-capability checks as the customer page. Bounded pages avoid per-product
// SQL reads; the resulting predicate is applied before staff list pagination.
// This runs inside the existing staff transaction, never a cross-request cache.
func (s *Store) availableSharedIDs(ctx context.Context, tx *ent.Tx, query *ent.ShopProductQuery) ([]string, error) {
	out := []string{}
	if s.supplier == nil {
		return out, nil
	}
	values, err := tx.SupplierConnection.Query().All(ctx)
	if err != nil {
		return nil, err
	}
	connections := map[string]*ent.SupplierConnection{}
	for _, value := range values {
		connections[value.ID] = value
	}
	after := ""
	for {
		q := query.Clone().Where(shopproduct.StateEQ("published"), func(selector *sql.Selector) {
			binding := sql.Table(supplierroutingbinding.Table).As("shared_availability_binding")
			selector.Where(sql.Exists(sql.Select(binding.C(supplierroutingbinding.FieldID)).From(binding).Where(sql.And(sql.ColumnsEQ(binding.C(supplierroutingbinding.FieldID), selector.C(shopproduct.FieldCurrentRelease)), sql.ColumnsEQ(binding.C(supplierroutingbinding.FieldShopProductID), selector.C(shopproduct.FieldID))))))
		}).Order(func(selector *sql.Selector) {
			selector.ClearOrder().OrderBy(selector.C(shopproduct.FieldID))
		}).Select(shopproduct.FieldID, shopproduct.FieldGameID, shopproduct.FieldState, shopproduct.FieldCurrentRelease).Limit(250)
		if after != "" {
			q.Where(shopproduct.IDGT(after))
		}
		rows, e := q.All(ctx)
		if e != nil {
			return nil, e
		}
		if len(rows) == 0 {
			return out, nil
		}
		ids, e := s.availableSharedPage(ctx, tx, rows, connections)
		if e != nil {
			return nil, e
		}
		out = append(out, ids...)
		if len(rows) < 250 {
			return out, nil
		}
		after = rows[len(rows)-1].ID
	}
}

func (s *Store) availableSharedPage(ctx context.Context, tx *ent.Tx, rows []*ent.ShopProduct, connections map[string]*ent.SupplierConnection) ([]string, error) {
	ids, releases := make([]string, 0, len(rows)), make([]string, 0, len(rows))
	for _, row := range rows {
		ids = append(ids, row.ID)
		releases = append(releases, row.CurrentRelease)
	}
	shared, err := tx.SupplierRoutingBinding.Query().Where(supplierroutingbinding.IDIn(releases...)).All(ctx)
	if err != nil {
		return nil, err
	}
	bindings := map[string]*ent.SupplierRoutingBinding{}
	for _, value := range shared {
		bindings[value.ID] = value
	}
	legacy, err := tx.SupplierBinding.Query().Where(supplierbinding.IDIn(releases...)).All(ctx)
	if err != nil {
		return nil, err
	}
	old := map[string]*ent.SupplierBinding{}
	for _, value := range legacy {
		old[value.ID] = value
	}
	stored, err := tx.ShopProductRelease.Query().Where(shopproductrelease.IDIn(releases...)).All(ctx)
	if err != nil {
		return nil, err
	}
	published := map[string]*ent.ShopProductRelease{}
	for _, value := range stored {
		published[value.ID] = value
	}
	records, err := tx.SupplierPriceReview.Query().Where(supplierpricereview.IDIn(ids...)).All(ctx)
	if err != nil {
		return nil, err
	}
	reviews := map[string]*ent.SupplierPriceReview{}
	for _, value := range records {
		reviews[value.ID] = value
	}
	out := []string{}
	for _, row := range rows {
		release := published[row.CurrentRelease]
		if release == nil {
			continue
		}
		value, e := definition(release.Data)
		if e != nil || len(Validate(value, true)) != 0 {
			continue
		}
		source, e := sourceForRelease(row, release, value, old[row.CurrentRelease], bindings[row.CurrentRelease])
		if e != nil || source.shared == nil {
			continue
		}
		if s.sourceAvailable(source, connections, reviews[row.ID], row.CurrentRelease) {
			out = append(out, row.ID)
		}
	}
	return out, nil
}
