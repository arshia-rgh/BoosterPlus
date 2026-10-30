package shop

import (
	"context"
	"encoding/json"
	"strings"

	"entgo.io/ent/dialect/sql"
	"entgo.io/ent/dialect/sql/sqljson"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/game"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproduct"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproductrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopstock"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// PublicProduct contains only published terms and indicative available capacity.
type PublicProduct struct {
	Notices           []string       `json:"notices,omitempty"`
	ID                string         `json:"id"`
	GameID            string         `json:"game_id"`
	GameSlug          string         `json:"game_slug"`
	ReleaseID         string         `json:"release_id"`
	Version           int            `json:"version"`
	Definition        Definition     `json:"definition"`
	Available         map[string]int `json:"available"`
	SupplierAvailable bool           `json:"supplier_available"`
	// Prices holds each enabled variant's server price at its minimum quantity.
	Prices map[string]discounts.PriceView `json:"prices,omitempty"`
	// From is the cheapest of Prices.
	From *discounts.PriceView `json:"from,omitempty"`
	// MaxPercentOff is the largest variant discount, for "Up to N% off".
	MaxPercentOff int `json:"max_percent_off,omitempty"`
}

// MarshalJSON hides staff artwork provenance only at the HTTP boundary. The
// full definition remains available internally for immutable purchase records.
func (p PublicProduct) MarshalJSON() ([]byte, error) {
	type customerProduct PublicProduct
	view := customerProduct(p)
	view.Definition.AssetSource = ""
	return json.Marshal(view)
}

// PublicPage is bounded by a stable product cursor. Filters apply before pagination.
type PublicPage struct {
	Items []PublicProduct `json:"items"`
	Next  string          `json:"next"`
}

// BrowseInput scopes discovery to one game and bounded release-backed filters.
type BrowseInput struct{ Slug, After, Search, Region, Category, Method, Sort string }

func publicProduct(ctx context.Context, c *ent.Client, row *ent.ShopProduct, g *ent.Game) (PublicProduct, error) {
	release, err := c.ShopProductRelease.Query().Where(shopproductrelease.IDEQ(row.CurrentRelease), shopproductrelease.ProductIDEQ(row.ID)).Only(ctx)
	if err != nil {
		return PublicProduct{}, err
	}
	definition, err := definition(release.Data)
	if err != nil {
		return PublicProduct{}, err
	}
	if len(Validate(definition, true)) != 0 {
		return PublicProduct{}, ErrConflict
	}
	out := PublicProduct{ID: row.ID, GameID: g.ID, GameSlug: g.Slug, ReleaseID: release.ID, Version: release.Version, Definition: definition, Available: map[string]int{}}
	legacy, err := c.SupplierBinding.Get(ctx, release.ID)
	if err != nil && !ent.IsNotFound(err) {
		return PublicProduct{}, err
	}
	shared, err := c.SupplierRoutingBinding.Get(ctx, release.ID)
	if err != nil && !ent.IsNotFound(err) {
		return PublicProduct{}, err
	}
	source, err := sourceForRelease(row, release, definition, legacy, shared)
	if err != nil {
		return PublicProduct{}, err
	}
	if source.legacy != nil {
		conn, e := c.SupplierConnection.Get(ctx, string(source.legacy.Data.Connection))
		if e != nil {
			return PublicProduct{}, e
		}
		out.SupplierAvailable = conn.PurchasesEnabled && conn.MerchantID == source.legacy.Data.MerchantID
		return out, nil
	}
	if source.shared != nil {
		out.Notices = suppliers.RoutingNotices(source.shared.Data)
		// Transactional callers must use the separate shared quote/reserve
		// authority. This helper never grants shared purchase permission.
		return out, nil
	}
	stocks, err := c.ShopStock.Query().Where(shopstock.ProductIDEQ(row.ID), shopstock.ReleaseIDEQ(release.ID), shopstock.EnabledEQ(true)).All(ctx)
	if err != nil {
		return PublicProduct{}, err
	}
	for _, stock := range stocks {
		if stock.Total >= stock.Reserved+stock.Committed {
			out.Available[stock.VariantKey] = stock.Total - stock.Reserved - stock.Committed
		}
	}
	return out, nil
}
func publicGame(ctx context.Context, c *ent.Client, slug string) (*ent.Game, error) {
	if !text(slug, 1, 80) {
		return nil, ErrInvalid
	}
	row, err := c.Game.Query().Where(game.SlugEQ(slug), game.PublishedEQ(true), game.ArchivedEQ(false), game.PausedEQ(false)).Only(ctx)
	if err != nil {
		return nil, err
	}
	available, err := catalog.GameAvailable(ctx, c, row, "shop")
	if err != nil {
		return nil, err
	}
	if !available {
		return nil, ErrConflict
	}
	return row, nil
}

// Published never returns draft, paused or archived product data.
func (s *Store) Published(ctx context.Context, slug, id string) (PublicProduct, error) {
	if !validID(id) {
		return PublicProduct{}, ErrInvalid
	}
	g, err := publicGame(ctx, s.client, slug)
	if err != nil {
		return PublicProduct{}, err
	}
	row, err := s.client.ShopProduct.Query().Where(shopproduct.IDEQ(id), shopproduct.GameIDEQ(g.ID), shopproduct.StateEQ("published")).Only(ctx)
	if ent.IsNotFound(err) {
		// A merged duplicate's old link serves the single surviving listing; its
		// own ID in the response tells the client the canonical URL.
		canonical, aliasErr := canonicalAlias(ctx, s.client, g.ID, id)
		if aliasErr != nil {
			return PublicProduct{}, err
		}
		row, err = s.client.ShopProduct.Query().Where(shopproduct.IDEQ(canonical), shopproduct.GameIDEQ(g.ID), shopproduct.StateEQ("published")).Only(ctx)
	}
	if err != nil {
		return PublicProduct{}, err
	}
	products, err := s.publicProducts(ctx, []*ent.ShopProduct{row}, g)
	if err != nil {
		return PublicProduct{}, err
	}
	if len(products) != 1 {
		return PublicProduct{}, ErrConflict
	}
	result := products[0]
	set, err := discounts.Load(ctx, s.client, s.now())
	if err != nil {
		return result, err
	}
	floor, err := productFloor(ctx, s.client, set, result.ReleaseID)
	if err != nil {
		return result, err
	}
	return withPrices(set, floor, result), nil
}

// Browse uses the immutable current release rather than mutable draft titles.
// All filters use released data and apply before stable keyset pagination.
func (s *Store) Browse(ctx context.Context, input BrowseInput) (PublicPage, error) {
	out := PublicPage{Items: []PublicProduct{}}
	if !input.validSort() || len(input.After) > 1024 || !text(input.Search, 0, 120) || !text(input.Region, 0, 80) || !text(input.Category, 0, 80) || !validDeliveryFilter(input.Method) {
		return out, ErrInvalid
	}
	g, err := publicGame(ctx, s.client, input.Slug)
	if err != nil {
		return out, err
	}
	q := s.client.ShopProduct.Query().Where(shopproduct.GameIDEQ(g.ID), shopproduct.StateEQ("published")).Order(ent.Asc(shopproduct.FieldID))
	q.Where(func(selector *sql.Selector) {
		selector.Where(s.visibleSupplierProduct(selector))
		released := sql.Table(shopproductrelease.Table)
		selector.Join(released).On(selector.C(shopproduct.FieldCurrentRelease), released.C(shopproductrelease.FieldID))
		if search := strings.TrimSpace(input.Search); search != "" {
			selector.Where(sql.Or(sqljson.StringContains(released.C(shopproductrelease.FieldData), search, sqljson.Path("title")), sqljson.StringContains(released.C(shopproductrelease.FieldData), search, sqljson.Path("description"))))
		}
		if input.Category != "" {
			selector.Where(sqljson.ValueEQ(released.C(shopproductrelease.FieldData), input.Category, sqljson.Path("category")))
		}
		if input.Method == "manual" {
			selector.Where(sql.Or(sql.Not(sqljson.HasKey(released.C(shopproductrelease.FieldData), sqljson.Path("supplier"))), sqljson.ValueIsNull(released.C(shopproductrelease.FieldData), sqljson.Path("supplier"))))
		} else if input.Method != "" {
			selector.Where(sqljson.ValueEQ(released.C(shopproductrelease.FieldData), input.Method, sqljson.Path("supplier", "method")))
		}
		if input.Region != "" {
			stock := sql.Table(shopstock.Table)
			selector.Where(sql.Or(
				sqljson.ValueEQ(released.C(shopproductrelease.FieldData), input.Region, sqljson.Path("variants", "[0]", "region")),
				sql.In(selector.C(shopproduct.FieldID), sql.Select(stock.C(shopstock.FieldProductID)).From(stock).Where(sql.And(sql.EQ(stock.C(shopstock.FieldRegion), input.Region), sql.EQ(stock.C(shopstock.FieldEnabled), true), sql.ColumnsEQ(stock.C(shopstock.FieldReleaseID), selector.C(shopproduct.FieldCurrentRelease))))),
			))
		}
	})
	// One rule set orders the page and prices its cards, so price sorting
	// follows exactly the amounts customers see.
	set, err := discounts.Load(ctx, s.client, s.now())
	if err != nil {
		return out, err
	}
	rows, next, err := s.orderedShopRows(ctx, q, input, set)
	if err != nil {
		return out, err
	}
	out.Next = next
	releases := make([]string, len(rows))
	for i, row := range rows {
		releases[i] = row.CurrentRelease
	}
	floors, err := pageFloors(ctx, s.client, set, releases)
	if err != nil {
		return out, err
	}
	products, err := s.publicProducts(ctx, rows, g)
	if err != nil {
		return PublicPage{}, err
	}
	for _, product := range products {
		out.Items = append(out.Items, withPrices(set, floors[product.ReleaseID], product))
	}
	return out, nil
}

func validDeliveryFilter(method string) bool {
	return method == "" || method == "manual" || method == "id" || method == "account" || method == "code"
}
func snapshot(value any) (map[string]any, error) {
	raw, err := json.Marshal(value)
	if err != nil {
		return nil, err
	}
	var out map[string]any
	err = json.Unmarshal(raw, &out)
	return out, err
}
