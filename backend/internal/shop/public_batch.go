package shop

import (
	"context"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproductrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopstock"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierconnection"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierpricereview"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/supplierroutingbinding"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// publicProducts reads one bounded page together. No cross-request stock, price,
// publication or purchasing decision is cached; reservations still recheck all
// authority in their transaction. This replaces several reads per product.
func (s *Store) publicProducts(ctx context.Context, rows []*ent.ShopProduct, g *ent.Game) ([]PublicProduct, error) {
	out := make([]PublicProduct, 0, len(rows))
	if len(rows) == 0 {
		return out, nil
	}
	ids, releases := make([]string, len(rows)), make([]string, len(rows))
	for i, row := range rows {
		ids[i], releases[i] = row.ID, row.CurrentRelease
	}
	stored, err := s.client.ShopProductRelease.Query().Where(shopproductrelease.IDIn(releases...)).All(ctx)
	if err != nil {
		return nil, err
	}
	byRelease := make(map[string]*ent.ShopProductRelease, len(stored))
	for _, release := range stored {
		byRelease[release.ID] = release
	}
	bindings, err := s.client.SupplierBinding.Query().Where(supplierbinding.IDIn(releases...)).All(ctx)
	if err != nil {
		return nil, err
	}
	byBinding := make(map[string]*ent.SupplierBinding, len(bindings))
	connections := make([]string, 0, len(bindings))
	for _, binding := range bindings {
		byBinding[binding.ID] = binding
		if binding.Data != nil {
			connections = append(connections, string(binding.Data.Connection))
		}
	}
	sharedBindings, err := s.client.SupplierRoutingBinding.Query().Where(supplierroutingbinding.IDIn(releases...)).All(ctx)
	if err != nil {
		return nil, err
	}
	byShared := make(map[string]*ent.SupplierRoutingBinding, len(sharedBindings))
	for _, binding := range sharedBindings {
		byShared[binding.ID] = binding
		if binding.Data != nil {
			for _, candidate := range binding.Data.Candidates {
				connections = append(connections, string(candidate.Mapping.Binding.Connection))
			}
		}
	}
	byConnection := map[string]*ent.SupplierConnection{}
	if len(connections) != 0 {
		values, e := s.client.SupplierConnection.Query().Where(supplierconnection.IDIn(connections...)).All(ctx)
		if e != nil {
			return nil, e
		}
		for _, value := range values {
			byConnection[value.ID] = value
		}
	}
	stocks, err := s.client.ShopStock.Query().Where(shopstock.ProductIDIn(ids...), shopstock.ReleaseIDIn(releases...), shopstock.EnabledEQ(true)).All(ctx)
	if err != nil {
		return nil, err
	}
	byStock := map[string][]*ent.ShopStock{}
	for _, stock := range stocks {
		byStock[stock.ReleaseID] = append(byStock[stock.ReleaseID], stock)
	}
	reviews, err := s.client.SupplierPriceReview.Query().Where(supplierpricereview.IDIn(ids...)).All(ctx)
	if err != nil {
		return nil, err
	}
	byReview := map[string]*ent.SupplierPriceReview{}
	for _, review := range reviews {
		byReview[review.ID] = review
	}
	for _, row := range rows {
		release := byRelease[row.CurrentRelease]
		if release == nil || release.ProductID != row.ID {
			return nil, ErrConflict
		}
		value, e := definition(release.Data)
		if e != nil {
			return nil, e
		}
		if len(Validate(value, true)) != 0 {
			return nil, ErrConflict
		}
		source, e := sourceForRelease(row, release, value, byBinding[row.CurrentRelease], byShared[row.CurrentRelease])
		if e != nil {
			return nil, e
		}
		// Repeat visibility on the loaded immutable bindings after SQL filtering.
		if !s.sourceVisible(source) {
			continue
		}
		product := PublicProduct{ID: row.ID, GameID: g.ID, GameSlug: g.Slug, ReleaseID: release.ID, Version: release.Version, Definition: value, Available: map[string]int{}}
		if source.shared != nil {
			product.Notices = suppliers.RoutingNotices(source.shared.Data)
		}
		if source.legacy != nil || source.shared != nil {
			product.SupplierAvailable = s.sourceAvailable(source, byConnection, byReview[row.ID], release.ID)
		} else {
			for _, stock := range byStock[release.ID] {
				if stock.ProductID == row.ID && stock.Total >= stock.Reserved+stock.Committed {
					product.Available[stock.VariantKey] = stock.Total - stock.Reserved - stock.Committed
				}
			}
		}
		out = append(out, product)
	}
	return out, nil
}
