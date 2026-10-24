package discountmanager

import (
	"context"
	"encoding/json"
	"sort"
	"strconv"
	"strings"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/accountlisting"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/catalogrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/game"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproduct"
	"github.com/arshia-rgh/BoosterPlus/backend/ent/shopproductrelease"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/shop"
)

// maxItems bounds one enumeration of published inventory for previews.
const maxItems = 3000

// Not-included reasons are staff-facing preview outcomes.
const (
	excludedSeller      = "seller_owned"
	excludedRule        = "excluded_by_rule"
	excludedUnavailable = "unavailable"
)

// item is one published price a discount could change.
type item struct {
	Line     discounts.Line
	Title    string
	GameID   string
	GameName string
	Currency string
	// Priced is false for custom services, whose price exists only per request.
	Priced bool
	// Unavailable explains why the item can never be discounted.
	Unavailable string
}

func (i item) category() string { return i.Line.Target.Category() }

// TargetView is one selectable item for the picker and previews.
type TargetView struct {
	Target   discounts.Target `json:"target"`
	Ref      string           `json:"ref"`
	Title    string           `json:"title"`
	GameID   string           `json:"game_id"`
	GameName string           `json:"game_name"`
	Currency string           `json:"currency,omitempty"`
	// AmountMinor is the regular price; empty for custom services.
	AmountMinor string `json:"amount_minor,omitempty"`
	Disabled    bool   `json:"disabled"`
	Reason      string `json:"reason,omitempty"`
}

func (i item) view() TargetView {
	v := TargetView{Target: i.Line.Target, Ref: i.Line.Target.Ref(), Title: i.Title, GameID: i.GameID, GameName: i.GameName, Currency: i.Currency, Reason: i.Unavailable, Disabled: i.Unavailable != ""}
	if i.Priced {
		v.AmountMinor = strconv.FormatInt(i.Line.Original, 10)
	}
	return v
}

// inventory enumerates published boost, shop and account prices of the given
// categories (all when empty), optionally limited to games.
func inventory(ctx context.Context, client *ent.Client, categories map[string]bool, games map[string]bool) ([]item, error) {
	want := func(category string) bool { return len(categories) == 0 || categories[category] }
	gameRows, err := client.Game.Query().Where(game.PublishedEQ(true), game.ArchivedEQ(false)).Order(ent.Asc(game.FieldName), ent.Asc(game.FieldID)).All(ctx)
	if err != nil {
		return nil, err
	}
	names := map[string]string{}
	out := []item{}
	for _, g := range gameRows {
		names[g.ID] = g.Name
		if len(games) > 0 && !games[g.ID] || !want(discounts.CategoryBoost) || g.CurrentRelease == "" {
			continue
		}
		release, readErr := client.CatalogRelease.Query().Where(catalogrelease.IDEQ(g.CurrentRelease), catalogrelease.GameIDEQ(g.ID)).Only(ctx)
		if readErr != nil {
			return nil, readErr
		}
		var config catalog.Configuration
		raw, readErr := json.Marshal(release.Configuration)
		if readErr != nil {
			return nil, readErr
		}
		if readErr = json.Unmarshal(raw, &config); readErr != nil {
			return nil, readErr
		}
		available := catalog.Available(config, g.Paused, "boost")
		for _, pack := range config.Packages {
			for _, variant := range pack.Variants {
				amount, parseErr := strconv.ParseInt(variant.AmountMinor, 10, 64)
				if parseErr != nil {
					continue
				}
				entry := item{Line: discounts.Line{Target: catalog.PackageTarget(g.ID, pack.Key), Original: amount}, Title: pack.Name + " · " + variant.Name, GameID: g.ID, GameName: g.Name, Currency: variant.Currency, Priced: true}
				if !available {
					entry.Unavailable = excludedUnavailable
				}
				out = append(out, entry)
			}
		}
		for _, service := range config.Services {
			// Custom requests are priced by an estimate or a staff quote.
			entry := item{Line: discounts.Line{Target: catalog.ServiceTarget(g.ID, service.Key)}, Title: service.Name + " (custom requests)", GameID: g.ID, GameName: g.Name}
			if !available {
				entry.Unavailable = excludedUnavailable
			}
			out = append(out, entry)
		}
	}
	if want(discounts.CategoryShop) {
		products, readErr := client.ShopProduct.Query().Where(shopproduct.StateEQ("published")).Order(ent.Asc(shopproduct.FieldID)).Limit(maxItems).All(ctx)
		if readErr != nil {
			return nil, readErr
		}
		for _, product := range products {
			if len(games) > 0 && !games[product.GameID] {
				continue
			}
			entry, ok, itemErr := shopItem(ctx, client, product, names)
			if itemErr != nil {
				return nil, itemErr
			}
			if ok {
				out = append(out, entry)
			}
		}
	}
	if want(discounts.CategoryAccounts) {
		listings, readErr := client.AccountListing.Query().Where(accountlisting.StateEQ("published")).Order(ent.Asc(accountlisting.FieldID)).Limit(maxItems).All(ctx)
		if readErr != nil {
			return nil, readErr
		}
		for _, row := range listings {
			if len(games) > 0 && !games[row.GameID] {
				continue
			}
			entry, itemErr := accountItem(ctx, client, row)
			if itemErr != nil {
				return nil, itemErr
			}
			out = append(out, entry)
		}
	}
	if len(out) > maxItems {
		out = out[:maxItems]
	}
	order := map[string]int{discounts.CategoryBoost: 0, discounts.CategoryShop: 1, discounts.CategoryAccounts: 2}
	sort.SliceStable(out, func(a, b int) bool {
		if order[out[a].category()] != order[out[b].category()] {
			return order[out[a].category()] < order[out[b].category()]
		}
		if out[a].GameName != out[b].GameName {
			return out[a].GameName < out[b].GameName
		}
		return strings.ToLower(out[a].Title) < strings.ToLower(out[b].Title)
	})
	return out, nil
}

// shopItem prices the cheapest enabled variant at its minimum quantity, as the
// public "From" price does, with the supplier cost floor where bound.
func shopItem(ctx context.Context, client *ent.Client, product *ent.ShopProduct, names map[string]string) (item, bool, error) {
	release, err := client.ShopProductRelease.Query().Where(shopproductrelease.IDEQ(product.CurrentRelease), shopproductrelease.ProductIDEQ(product.ID)).Only(ctx)
	if ent.IsNotFound(err) {
		return item{}, false, nil
	}
	if err != nil {
		return item{}, false, err
	}
	var definition shop.Definition
	raw, err := json.Marshal(release.Data)
	if err != nil {
		return item{}, false, err
	}
	if err = json.Unmarshal(raw, &definition); err != nil {
		return item{}, false, err
	}
	entry := item{Line: discounts.Line{Target: discounts.ShopTarget(product.ID), GameID: product.GameID}, Title: definition.Title, GameID: product.GameID, GameName: names[product.GameID], Priced: true}
	for _, variant := range definition.Variants {
		if !variant.Enabled {
			continue
		}
		total, totalErr := shop.Total(variant, max(variant.MinQuantity, 1))
		if totalErr != nil {
			continue
		}
		amount, ok := discounts.ParseMinor(total)
		if !ok {
			continue
		}
		if entry.Line.Original == 0 || shop.LowerPrice(variant.Currency, amount, entry.Currency, entry.Line.Original) {
			entry.Line.Original, entry.Currency = amount, variant.Currency
		}
	}
	if entry.Line.Original == 0 {
		return item{}, false, nil
	}
	floor, err := discounts.SupplierFloor(ctx, client, release.ID)
	if err != nil {
		return item{}, false, err
	}
	line, bounded := floor.Bound(entry.Line)
	if !bounded {
		entry.Unavailable = excludedUnavailable
	}
	entry.Line = line
	if names[product.GameID] == "" {
		entry.Unavailable = excludedUnavailable
	}
	return entry, true, nil
}

// accountItem describes a published listing. Seller consignment listings are
// shown but never discounted by staff rules.
func accountItem(ctx context.Context, client *ent.Client, row *ent.AccountListing) (item, error) {
	facts, err := discounts.ListingFacts(ctx, client, row)
	if err != nil {
		return item{}, err
	}
	entry := item{Line: discounts.Line{Target: discounts.Target{Kind: discounts.KindAccount, ID: row.ID}, GameID: row.GameID, Original: facts.Total, AccountBase: facts.Base},
		Title: row.PublicTitle, GameID: row.GameID, GameName: row.GameName, Currency: facts.Currency, Priced: true}
	switch row.Origin {
	case accountlisting.OriginConsignment:
		entry.Line.SellerOwned = true
		entry.Unavailable = excludedSeller
	case accountlisting.OriginBuyFirst:
		paid, costErr := discounts.PurchaseCost(ctx, client, row.OfferID)
		if costErr != nil {
			return item{}, costErr
		}
		if paid == 0 {
			entry.Unavailable = excludedUnavailable
		}
		entry.Line.Floor, entry.Line.FloorReason = paid, discounts.FloorPurchaseCost
	case accountlisting.OriginPlayora:
		// Staff-created listings have no cost floor beyond the USD 1.00 minimum.
	}
	if facts.Currency != "USD" || facts.Undiscountable {
		entry.Unavailable = excludedUnavailable
	}
	return entry, nil
}
