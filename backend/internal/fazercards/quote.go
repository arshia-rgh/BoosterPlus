package fazercards

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"math/big"
	"strings"

	"github.com/arshia-rgh/BoosterPlus/backend/internal/suppliers"
)

// QuoteOffer refreshes one exact reviewed native offer and checks fresh stock.
// It does not reserve inventory or provide an atomic maximum purchase price.
func (c *Client) QuoteOffer(ctx context.Context, reviewed suppliers.Product, offerID string, quantity suppliers.Decimal) (suppliers.Quote, error) {
	if len(reviewed.ReviewIssues) != 0 || len(reviewed.Offers) != 1 || reviewed.Offers[0].ID != offerID || !reviewed.Offers[0].Available || len(reviewed.Offers[0].ReviewIssues) != 0 || suppliers.ValidateQuantity(reviewed.Offers[0].Quantity, quantity) != nil {
		return suppliers.Quote{}, suppliers.ErrInvalid
	}
	previous := reviewed.Offers[0]
	if _, err := ReviewedProduct(reviewed, previous.Fields); err != nil {
		return suppliers.Quote{}, suppliers.ErrEvidence
	}
	if err := c.verifyPurchaseAccount(ctx); err != nil {
		if errors.Is(err, ErrSubscriptionInactive) {
			unavailable := previous
			unavailable.Available = false
			return suppliers.Quote{Connection: c.Connection(), MerchantID: c.MerchantID(), Product: reviewed, Offer: unavailable, Quantity: quantity}, errors.Join(suppliers.ErrUnavailable, err)
		}
		return suppliers.Quote{}, err
	}
	source := reviewed.Source
	category := suppliers.DiscoveryCategory{Key: sourceKey(source.Family, source.CategoryID), Family: source.Family, NativeID: source.CategoryID}
	products, err := c.quotePage(ctx, category)
	if err != nil {
		return suppliers.Quote{}, err
	}
	for _, product := range products {
		if product.ID != reviewed.ID {
			continue
		}
		current, e := ReviewedProduct(product, previous.Fields)
		if e != nil {
			return suppliers.Quote{}, suppliers.ErrChanged
		}
		next := current.Offers[0]
		quote := suppliers.Quote{Connection: c.Connection(), MerchantID: c.MerchantID(), Product: current, Offer: next, Quantity: quantity}
		if !sameFazerRequirements(reviewed, current) {
			return quote, suppliers.ErrChanged
		}
		if !next.Available || suppliers.ValidateQuantity(next.Quantity, quantity) != nil {
			return quote, suppliers.ErrUnavailable
		}
		amount, e := quantity.Rational()
		if e != nil || !amount.IsInt() {
			return quote, suppliers.ErrInvalid
		}
		if source.Family == string(GiftCard) && (current.Source.Stock == nil || amount.Cmp(new(big.Rat).SetInt64(int64(*current.Source.Stock))) > 0) {
			return quote, suppliers.ErrUnavailable
		}
		unit, e := next.Cost.Rational()
		if e != nil || unit.Sign() <= 0 {
			return quote, suppliers.ErrEvidence
		}
		total := new(big.Rat).Mul(unit, amount)
		quote.TotalCost = suppliers.Decimal(strings.TrimRight(strings.TrimRight(total.FloatString(18), "0"), "."))
		parsed, e := quote.TotalCost.Rational()
		if e != nil || parsed.Cmp(total) != 0 {
			return quote, suppliers.ErrEvidence
		}
		return quote, nil
	}
	// The exact product is no longer in its category: report this offer as
	// unavailable rather than as a failed check.
	unavailable := previous
	unavailable.Available = false
	return suppliers.Quote{Connection: c.Connection(), MerchantID: c.MerchantID(), Product: reviewed, Offer: unavailable, Quantity: quantity}, suppliers.ErrUnavailable
}

func sameFazerRequirements(a, b suppliers.Product) bool {
	strip := func(value suppliers.Product) suppliers.Product {
		value.Name, value.Icon = "", ""
		value.IsReleased = nil
		if value.Source != nil {
			source := *value.Source
			source.Stock = nil
			value.Source = &source
		}
		value.Offers = append([]suppliers.Offer{}, value.Offers...)
		for i := range value.Offers {
			value.Offers[i].Cost = "0"
			value.Offers[i].Name = ""
			value.Offers[i].Available = true
		}
		return value
	}
	x, e1 := json.Marshal(strip(a))
	y, e2 := json.Marshal(strip(b))
	return e1 == nil && e2 == nil && bytes.Equal(x, y)
}
