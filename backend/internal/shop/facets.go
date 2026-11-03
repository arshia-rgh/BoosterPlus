package shop

import (
	"context"
	stdsql "database/sql"
	"errors"
	"slices"
	"strings"

	"entgo.io/ent/dialect"
	"entgo.io/ent/dialect/sql"
	"entgo.io/ent/dialect/sql/sqljson"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproduct"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproductrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopstock"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingbinding"
)

// PublicFilters contains only facets from visible published shop releases.
type PublicFilters struct {
	Regions    []string `json:"regions"`
	Categories []string `json:"categories"`
}

// PublicFilters projects distinct released facets, never private imported rows.
func (s *Store) PublicFilters(ctx context.Context, slug string) (out PublicFilters, err error) {
	out = PublicFilters{Regions: []string{}, Categories: []string{}}
	game, err := publicGame(ctx, s.client, slug)
	if err != nil {
		return out, err
	}
	query, args := s.visibleCatalogSQL([]string{game.ID})
	tx, err := s.client.Tx(ctx)
	if err != nil {
		return out, err
	}
	defer func() {
		if err != nil {
			err = errors.Join(err, tx.Rollback())
		}
	}()
	rows, err := tx.QueryContext(ctx, "WITH visible AS ("+query+`)
 SELECT 'category' kind, JSON_UNQUOTE(JSON_EXTRACT(data,'$.category')) value FROM visible
 UNION `+publicRegionsSQL+`
 LIMIT 1001`, args...)
	if err != nil {
		return out, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	count := 0
	for rows.Next() {
		var kind, value string
		if err = rows.Scan(&kind, &value); err != nil {
			break
		}
		count++
		if value == "" {
			continue
		}
		if kind == "region" {
			out.Regions = append(out.Regions, value)
		} else {
			out.Categories = append(out.Categories, value)
		}
	}
	err = errors.Join(err, rows.Err())
	if err != nil {
		return out, err
	}
	if count > 1000 {
		return out, ErrConflict
	}
	slices.SortFunc(out.Regions, compareShopRegion)
	slices.Sort(out.Categories)
	return out, tx.Commit()
}

// visibleCatalogSQL selects the released data for storefront facets.
func (s *Store) visibleCatalogSQL(gameIDs []string) (string, []any) {
	product := sql.Table(shopproduct.Table).As("p")
	release := sql.Table(shopproductrelease.Table).As("r")
	args := make([]any, len(gameIDs))
	for i, id := range gameIDs {
		args[i] = id
	}
	visible := sql.Dialect(dialect.MySQL).Select(product.C(shopproduct.FieldID), product.C(shopproduct.FieldCurrentRelease), release.C(shopproductrelease.FieldData)).From(product)
	visible.Join(release).On(product.C(shopproduct.FieldCurrentRelease), release.C(shopproductrelease.FieldID))
	visible.Where(sql.And(sql.ColumnsEQ(release.C(shopproductrelease.FieldProductID), product.C(shopproduct.FieldID)), sql.In(product.C(shopproduct.FieldGameID), args...), sql.EQ(product.C(shopproduct.FieldState), "published"), s.visibleSupplierProduct(visible)))
	return visible.Query()
}

const publicRegionsSQL = `SELECT 'region', s.region FROM visible v JOIN shop_stocks s ON s.product_id=v.id AND s.release_id=v.current_release WHERE s.enabled=1 AND (JSON_EXTRACT(v.data,'$.supplier') IS NULL OR JSON_TYPE(JSON_EXTRACT(v.data,'$.supplier'))='NULL')
 UNION SELECT 'region', JSON_UNQUOTE(JSON_EXTRACT(data,'$.variants[0].region')) FROM visible WHERE JSON_EXTRACT(data,'$.supplier') IS NOT NULL AND JSON_TYPE(JSON_EXTRACT(data,'$.supplier'))<>'NULL'`

// CatalogFigures visits a product's current release and its two possible
// binding rows by primary key. Count each visible ID once, including manual
// listings with zero stock rows; only enabled, release-owned stock supplies a
// manual region. Region labels are distinct, sorted and exclude Global. The
// caller's transaction binds all fields to one snapshot.
func (s *Store) CatalogFigures(ctx context.Context, tx *ent.Tx, gameIDs []string) (total int, regions []string, err error) {
	if len(gameIDs) == 0 {
		return 0, nil, nil
	}
	product := sql.Table(shopproduct.Table).As("p")
	release := sql.Table(shopproductrelease.Table).As("r")
	legacy := sql.Table(supplierbinding.Table).As("b")
	shared := sql.Table(supplierroutingbinding.Table).As("rb")
	stock := sql.Table(shopstock.Table).As("s")
	cur := product.C(shopproduct.FieldCurrentRelease)
	id := product.C(shopproduct.FieldID)
	q := sql.Dialect(dialect.MySQL).Select(id).From(product)
	q.Join(release).OnP(sql.And(sql.ColumnsEQ(release.C(shopproductrelease.FieldID), cur), sql.ColumnsEQ(release.C(shopproductrelease.FieldProductID), id)))
	q.LeftJoin(legacy).On(legacy.C(supplierbinding.FieldID), cur)
	q.LeftJoin(shared).On(shared.C(supplierroutingbinding.FieldID), cur)
	manual := sql.Or(sql.Not(sqljson.HasKey(release.C(shopproductrelease.FieldData), sqljson.Path("supplier"))), sqljson.ValueIsNull(release.C(shopproductrelease.FieldData), sqljson.Path("supplier")))
	q.LeftJoin(stock).OnP(sql.And(manual, sql.ColumnsEQ(stock.C(shopstock.FieldProductID), id), sql.ColumnsEQ(stock.C(shopstock.FieldReleaseID), cur), sql.EQ(stock.C(shopstock.FieldEnabled), true)))
	// A visible manual product with no matching stock has no region. Do not
	// substitute its authored variant's private/unreleased region.
	q.AppendSelectExpr(sql.Raw("CASE WHEN JSON_EXTRACT(r.data,'$.supplier') IS NULL OR JSON_TYPE(JSON_EXTRACT(r.data,'$.supplier'))='NULL' THEN s.region ELSE JSON_UNQUOTE(JSON_EXTRACT(r.data,'$.variants[0].region')) END"))
	args := make([]any, len(gameIDs))
	for i, g := range gameIDs {
		args[i] = g
	}
	noLegacy, noShared := sql.IsNull(legacy.C(supplierbinding.FieldID)), sql.IsNull(shared.C(supplierroutingbinding.FieldID))
	legacyAllowed, sharedAllowed := s.visibleMerchants(legacy, shared)
	q.Where(sql.And(sql.In(product.C(shopproduct.FieldGameID), args...), sql.EQ(product.C(shopproduct.FieldState), "published"), sql.Or(
		sql.And(noLegacy, noShared, manual),
		sql.And(noShared, legacyAllowed, sql.ColumnsEQ(legacy.C(supplierbinding.FieldShopProductID), id), sql.ColumnsEQ(legacy.C(supplierbinding.FieldReleaseID), cur)),
		sql.And(noLegacy, sharedAllowed, sql.ColumnsEQ(shared.C(supplierroutingbinding.FieldShopProductID), id), sql.ColumnsEQ(shared.C(supplierroutingbinding.FieldReleaseID), cur)),
	))).OrderBy(id)
	query, params := q.Query()
	rows, err := tx.QueryContext(ctx, query, params...)
	if err != nil {
		return 0, nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	seen := figureRegions{}
	var previous string
	for rows.Next() {
		var productID string
		var region stdsql.NullString
		if err = rows.Scan(&productID, &region); err != nil {
			return 0, nil, err
		}
		if previous != productID {
			total++
			previous = productID
		}
		if region.Valid {
			if err = seen.add(region.String); err != nil {
				return 0, nil, err
			}
		}
	}
	return total, seen.sorted(), rows.Err()
}

// Region uniqueness and the memory bound apply to the same published metric.
// Keep the lexically first raw spelling, just as sorting the old labels did.
type figureRegions map[string]string

func (r figureRegions) add(raw string) error {
	key := strings.ToLower(strings.TrimSpace(raw))
	if key == "" || key == "global" {
		return nil
	}
	prior, exists := r[key]
	if !exists && len(r) >= 1000 {
		return ErrConflict
	}
	if !exists || raw < prior {
		r[key] = raw
	}
	return nil
}

func (r figureRegions) sorted() []string {
	keys := make([]string, 0, len(r))
	for key := range r {
		keys = append(keys, key)
	}
	slices.Sort(keys)
	labels := make([]string, 0, len(keys))
	for _, key := range keys {
		labels = append(labels, strings.TrimSpace(r[key]))
	}
	return labels
}
