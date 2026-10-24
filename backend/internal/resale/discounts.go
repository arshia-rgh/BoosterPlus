package resale

import (
	"context"
	"strconv"

	"github.com/arshia-rgh/BoosterPlus/backend/ent"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/catalog"
	"github.com/arshia-rgh/BoosterPlus/backend/internal/discounts"
)

// PriceBreakdown lists the public account price facts. Discounted fields are
// present only when a discount applies; the buyer commission is then charged
// on the discounted base.
type PriceBreakdown struct {
	BaseMinor  string `json:"base_minor"`
	FeeMinor   string `json:"fee_minor"`
	TotalMinor string `json:"total_minor"`
	// DiscountMinor is taken off the base (B − B′); the 5% buyer commission
	// is then charged on DiscountedBaseMinor, so base − discount + discounted
	// fee = total. SavingMinor is what the buyer saves on the total.
	DiscountMinor       string `json:"discount_minor,omitempty"`
	DiscountedBaseMinor string `json:"discounted_base_minor,omitempty"`
	DiscountedFeeMinor  string `json:"discounted_fee_minor,omitempty"`
	OriginalTotalMinor  string `json:"original_total_minor,omitempty"`
	SavingMinor         string `json:"saving_minor,omitempty"`
}

// listingFacts converts a listing and its published product into price facts.
// A published amount that is not an exact positive amount cannot be shown or
// charged; an unreadable commission base keeps the published price.
func listingFacts(row *ent.AccountListing, product Product) (discounts.Listing, error) {
	total, ok := discounts.ParseMinor(product.AmountMinor)
	if !ok {
		return discounts.Listing{}, ErrConflict
	}
	facts := discounts.Listing{ID: row.ID, GameID: row.GameID, Origin: string(row.Origin), OfferID: row.OfferID, Currency: product.Currency, Total: total}
	if product.Commission != nil {
		base, readable := discounts.ParseMinor(product.Commission.BaseMinor)
		facts.Base, facts.Undiscountable = base, !readable
	}
	return facts, nil
}

// pricedListing adds the live customer price and breakdown to a public listing.
func pricedListing(ctx context.Context, client *ent.Client, set *discounts.Set, row *ent.AccountListing, value PublicListing) (PublicListing, discounts.AccountPrice, error) {
	facts, err := listingFacts(row, value.Product)
	if err != nil {
		return value, discounts.AccountPrice{}, err
	}
	price, err := set.Account(ctx, client, facts)
	if err != nil {
		return value, price, err
	}
	view := price.View
	value.Price = &view
	if c := value.Product.Commission; c != nil {
		breakdown := PriceBreakdown{BaseMinor: c.BaseMinor, FeeMinor: c.FeeMinor, TotalMinor: c.TotalMinor}
		base, e1 := strconv.ParseInt(c.BaseMinor, 10, 64)
		discounted, e2 := int64(0), error(nil)
		if price.Buyer != nil {
			discounted, e2 = strconv.ParseInt(price.Buyer.BaseMinor, 10, 64)
		}
		if price.Buyer != nil && price.Adjustment != nil && e1 == nil && e2 == nil {
			breakdown.DiscountMinor = strconv.FormatInt(base-discounted, 10)
			breakdown.SavingMinor = price.Adjustment.AmountOffMinor
			breakdown.DiscountedBaseMinor = price.Buyer.BaseMinor
			breakdown.DiscountedFeeMinor = price.Buyer.FeeMinor
			breakdown.OriginalTotalMinor = c.TotalMinor
			breakdown.TotalMinor = price.Buyer.TotalMinor
		}
		value.PriceBreakdown = &breakdown
	}
	return value, price, nil
}

// discountLines appends the captured discount to the account price lines.
func discountLines(product Product, adjustment *discounts.Adjustment) []catalog.PriceLine {
	lines := accountPriceLines(product)
	if adjustment != nil {
		lines = append(lines, catalog.PriceLine{Key: "discount", Label: discounts.LineLabel(adjustment.PercentOff), AmountMinor: "-" + adjustment.AmountOffMinor})
	}
	return lines
}
