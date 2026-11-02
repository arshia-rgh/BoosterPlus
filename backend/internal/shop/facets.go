package shop

import (
	"context"
	stdsql "database/sql"
	"errors"
	"slices"
	"strconv"

	"entgo.io/ent/dialect"
	"entgo.io/ent/dialect/sql"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproduct"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproductrelease"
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

// visibleCatalogSQL is shared by storefront facets and public catalog figures.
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

// CatalogFigures counts canonical published shop entries without reading products,
// fetching prices or contacting suppliers. Use the caller's consistent snapshot.
func (s *Store) CatalogFigures(ctx context.Context, tx *ent.Tx, gameIDs []string) (total int, regions []string, err error) {
	if len(gameIDs) == 0 {
		return 0, nil, nil
	}
	query, args := s.visibleCatalogSQL(gameIDs)
	rows, err := tx.QueryContext(ctx, "WITH visible AS ("+query+`)
 SELECT 'offers' kind, CAST(COUNT(*) AS CHAR) value FROM visible
 UNION ALL `+publicRegionsSQL+`
 LIMIT 1002`, args...)
	if err != nil {
		return 0, nil, err
	}
	defer func() { err = errors.Join(err, rows.Close()) }()
	rowCount := 0
	foundTotal := false
	for rows.Next() {
		rowCount++
		var kind string
		var value stdsql.NullString
		if err = rows.Scan(&kind, &value); err != nil {
			break
		}
		if kind == "offers" {
			foundTotal = true
			total, err = strconv.Atoi(value.String)
			if err != nil {
				break
			}
		} else if value.Valid {
			regions = append(regions, value.String)
		}
	}
	err = errors.Join(err, rows.Err())
	if err != nil {
		return 0, nil, err
	}
	if !foundTotal || rowCount > 1001 {
		return 0, nil, ErrConflict
	}
	return total, regions, err
}
