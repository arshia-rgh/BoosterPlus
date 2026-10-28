package shop

import (
	"context"
	"errors"
	"slices"

	"entgo.io/ent/dialect"
	"entgo.io/ent/dialect/sql"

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
	product := sql.Table(shopproduct.Table).As("p")
	release := sql.Table(shopproductrelease.Table).As("r")
	visible := sql.Dialect(dialect.MySQL).Select(product.C(shopproduct.FieldID), product.C(shopproduct.FieldCurrentRelease), release.C(shopproductrelease.FieldData)).From(product)
	visible.Join(release).On(product.C(shopproduct.FieldCurrentRelease), release.C(shopproductrelease.FieldID))
	visible.Where(sql.And(sql.ColumnsEQ(release.C(shopproductrelease.FieldProductID), product.C(shopproduct.FieldID)), sql.EQ(product.C(shopproduct.FieldGameID), game.ID), sql.EQ(product.C(shopproduct.FieldState), "published"), s.visibleSupplierProduct(visible)))
	query, args := visible.Query()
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
 UNION SELECT 'region', s.region FROM visible v JOIN shop_stocks s ON s.product_id=v.id AND s.release_id=v.current_release WHERE s.enabled=1 AND (JSON_EXTRACT(v.data,'$.supplier') IS NULL OR JSON_TYPE(JSON_EXTRACT(v.data,'$.supplier'))='NULL')
 UNION SELECT 'region', JSON_UNQUOTE(JSON_EXTRACT(data,'$.variants[0].region')) FROM visible WHERE JSON_EXTRACT(data,'$.supplier') IS NOT NULL AND JSON_TYPE(JSON_EXTRACT(data,'$.supplier'))<>'NULL'
 LIMIT 1001`, args...)
	if err != nil {
		return out, err
	}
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
	err = errors.Join(err, rows.Err(), rows.Close())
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
