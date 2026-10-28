package shop

import (
	"context"
	"fmt"
	"strconv"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// QuantityPrice is the exact server price of one variant line. The browser
// never multiplies or discounts amounts itself.
type QuantityPrice struct {
	Variant  string              `json:"variant"`
	Quantity int                 `json:"quantity"`
	Price    discounts.PriceView `json:"price"`
	Lines    []catalog.PriceLine `json:"lines"`
}

// productFloor reads a release's supplier cost floor, only when a live rule
// can discount shop products at all.
func productFloor(ctx context.Context, client *ent.Client, set *discounts.Set, releaseID string) (discounts.Floor, error) {
	if !set.Reaches(discounts.CategoryShop) {
		return discounts.Floor{}, nil
	}
	floors, err := pageFloors(ctx, client, set, []string{releaseID})
	return floors[releaseID], err
}

// pageFloors reads the floors of many releases with bounded batch queries,
// only when a live rule can discount shop products at all.
func pageFloors(ctx context.Context, client *ent.Client, set *discounts.Set, releaseIDs []string) (map[string]discounts.Floor, error) {
	if !set.Reaches(discounts.CategoryShop) {
		return map[string]discounts.Floor{}, nil
	}
	return discounts.SupplierFloors(ctx, client, releaseIDs)
}

// variantPrice resolves the best discount for a variant at a quantity. A
// product whose supplier cost is unreadable keeps its price: it is never
// discounted below a guess.
func variantPrice(set *discounts.Set, productID, gameID string, floor discounts.Floor, variant Variant, quantity int) (int64, *discounts.Result, error) {
	total, err := Total(variant, quantity)
	if err != nil {
		return 0, nil, err
	}
	amount, ok := discounts.ParseMinor(total)
	if !ok {
		return 0, nil, ErrInvalid
	}
	line, bounded := floor.Bound(discounts.Line{Target: discounts.ShopTarget(productID), GameID: gameID, Original: amount})
	if !bounded {
		return amount, nil, nil
	}
	return amount, set.Best(line, ""), nil
}

// effectiveAmount is what the customer pays after the winning discount.
func effectiveAmount(amount int64, best *discounts.Result) int64 {
	if best == nil || !best.Outcome.Saves() {
		return amount
	}
	return best.Outcome.FinalMinor
}

// LowerPrice orders card prices: USD first, other currencies in deterministic
// separate groups, then the lower amount. Nominal amounts are never compared
// across currencies as if converted.
func LowerPrice(currency string, amount int64, otherCurrency string, otherAmount int64) bool {
	if c := compareShopCurrency(currency, otherCurrency); c != 0 {
		return c < 0
	}
	return amount < otherAmount
}

// withPrices adds each enabled variant's price at its minimum quantity, the
// card price as "from" (chosen exactly as the price sort key is), and the
// largest percent when variants differ.
func withPrices(set *discounts.Set, floor discounts.Floor, product PublicProduct) PublicProduct {
	product.Prices = map[string]discounts.PriceView{}
	var from *discounts.PriceView
	fromAmount := int64(0)
	for _, variant := range product.Definition.Variants {
		if !variant.Enabled {
			continue
		}
		amount, best, err := variantPrice(set, product.ID, product.GameID, floor, variant, max(variant.MinQuantity, 1))
		if err != nil {
			continue
		}
		view := discounts.View(variant.Currency, amount, best)
		product.Prices[variant.Key] = view
		final := effectiveAmount(amount, best)
		if from == nil || LowerPrice(variant.Currency, final, from.Currency, fromAmount) {
			copied := view
			from, fromAmount = &copied, final
		}
		if view.Discount != nil && view.Discount.PercentOff > product.MaxPercentOff {
			product.MaxPercentOff = view.Discount.PercentOff
		}
	}
	product.From = from
	return product
}

// Price returns the exact discounted price for a manual variant and quantity.
func (s *Store) Price(ctx context.Context, slug, id, variantKey string, quantity int) (QuantityPrice, error) {
	product, err := s.Published(ctx, slug, id)
	if err != nil {
		return QuantityPrice{}, err
	}
	if product.Definition.Supplier != nil {
		return QuantityPrice{}, &Invalid{[]Issue{{Path: "supplier", Message: "Review a fresh price for this supplier product."}}}
	}
	var variant *Variant
	for i := range product.Definition.Variants {
		if product.Definition.Variants[i].Key == variantKey {
			variant = &product.Definition.Variants[i]
		}
	}
	if variant == nil {
		return QuantityPrice{}, ErrInvalid
	}
	set, err := discounts.Load(ctx, s.client, s.now())
	if err != nil {
		return QuantityPrice{}, err
	}
	floor, err := productFloor(ctx, s.client, set, product.ReleaseID)
	if err != nil {
		return QuantityPrice{}, err
	}
	amount, best, err := variantPrice(set, product.ID, product.GameID, floor, *variant, quantity)
	if err != nil {
		return QuantityPrice{}, err
	}
	return QuantityPrice{Variant: variant.Key, Quantity: quantity, Price: discounts.View(variant.Currency, amount, best), Lines: shopLines(*variant, quantity, amount, discounts.Capture(best))}, nil
}

// shopLines is the quantity line plus the discount line, when one applies.
func shopLines(variant Variant, quantity int, amount int64, adjustment *discounts.Adjustment) []catalog.PriceLine {
	if adjustment == nil {
		return []catalog.PriceLine{}
	}
	return []catalog.PriceLine{
		{Key: "item", Label: strconv.Itoa(quantity) + " × " + variant.Currency + " " + minorText(variant.UnitAmountMinor), AmountMinor: strconv.FormatInt(amount, 10)},
		{Key: "discount", Label: discounts.LineLabel(adjustment.PercentOff), AmountMinor: "-" + adjustment.AmountOffMinor},
	}
}

// supplierSale applies the best discount to a fresh supplier quote, never
// below the quote's exact supplier cost.
func supplierSale(set *discounts.Set, product PublicProduct, amount string, cost suppliers.Decimal) (*discounts.Result, error) {
	original, err := strconv.ParseInt(amount, 10, 64)
	if err != nil {
		return nil, ErrConflict
	}
	floor, ok := discounts.CostCents(cost)
	if !ok {
		return nil, nil
	}
	return set.Best(discounts.Line{Target: discounts.ShopTarget(product.ID), GameID: product.GameID, Original: original, Floor: floor, FloorReason: discounts.FloorSupplierCost}, ""), nil
}

// minorText formats whole minor units as "2.00" for line labels.
func minorText(value string) string {
	amount, err := strconv.ParseInt(value, 10, 64)
	if err != nil {
		return value
	}
	return strconv.FormatInt(amount/100, 10) + "." + fmt.Sprintf("%02d", amount%100)
}
